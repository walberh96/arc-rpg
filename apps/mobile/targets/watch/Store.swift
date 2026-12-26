// The watch's side of the game: what the phone sent, what is counted here, and the ways to confirm it. It pays nothing.
import SwiftUI
import UserNotifications
import WatchConnectivity
import WatchKit
import WidgetKit

/// What the server paid for one confirmation, as packages/rules/src/game.ts says it.
struct Paid: Decodable {
  let xp: Int, stat: String, statGain: Double, statRose: Int?, levels: [Int], points: Int, day: Cleared?
  struct Cleared: Decodable { let xp: Int, streak: Int }
}

/// What was paid and not seen yet. It can come after the wait for signal, with the quest's own screen gone.
struct Prize: Identifiable {
  let q: Quest, paid: Paid
  var id: String { q.key }
  /// The heat of a cleared day or a new level. A quest alone stays cold.
  var hot: Bool { paid.day != nil || !paid.levels.isEmpty }
}

enum Answer {
  case paid
  /// It was paid already: by the phone, or by an answer that got lost on the way here.
  case done
  case waiting
  case refused(String)
}

@MainActor @Observable final class Store: NSObject {
  static let shared = Store()
  private(set) var wrist: Wrist? = Kept.read("wrist")
  private(set) var counts: Counts = Kept.read("counts") ?? Counts()
  /// The quest on the screen, by its key.
  var path: [String] = []
  var prize: Prize?

  private override init() {
    super.init()
    WCSession.default.delegate = self
    WCSession.default.activate()
    UNUserNotificationCenter.current().delegate = self
    _ = left // what the system sent while this app was closed is told to whoever opens the session again
  }

  func today(at now: Date = .now) -> Today? { Today(wrist, counts, on: now) }

  // MARK: the phone

  /// Asks the phone for the day, which opens the app there, behind. Without it, what is kept here stands.
  func wake() async {
    guard !waking else { return }
    waking = true
    if let answer = await ask([:]) { take(answer, asked: true) }
    waking = false
    await retry()
  }
  private var waking = false

  /// What the phone sent. It comes by two ways, so one that was overtaken is dropped; its answer to this watch is always the last word.
  private func take(_ message: [String: Any], asked: Bool = false) {
    guard let json = message["wrist"] as? String, let at = message["at"] as? Double, asked || at >= Kept.read("at") ?? 0 else { return }
    Kept.write("at", at)
    wrist = try? JSONDecoder().decode(Wrist.self, from: Data(json.utf8)) // an empty one: nobody is signed in on the phone
    Kept.write("wrist", wrist)
    WidgetCenter.shared.reloadAllTimelines()
    Task { await retry() } // what the phone confirmed without signal: this watch may have some
  }

  /// The phone's answer, or nil when it is not near or takes too long: opening its app behind can.
  private func ask(_ message: [String: Any]) async -> [String: Any]? {
    guard WCSession.default.activationState == .activated, WCSession.default.isReachable else { return nil }
    return await withCheckedContinuation { waiting in
      var open = true
      @MainActor func finish(_ answer: [String: Any]?) { if open { open = false; waiting.resume(returning: answer) } }
      WCSession.default.sendMessage(message, replyHandler: { answer in Task { @MainActor in finish(answer) } }, errorHandler: { _ in Task { @MainActor in finish(nil) } })
      Task { try? await Task.sleep(for: .seconds(10)); finish(nil) }
    }
  }

  /// What was counted goes to the phone as it is counted, or when it comes near.
  func tell() {
    guard counts.day == wrist?.days.first?.day, let json = try? JSONEncoder().encode(counts) else { return }
    try? WCSession.default.updateApplicationContext(["counts": String(decoding: json, as: UTF8.self)])
  }

  // MARK: counting

  private func change(_ edit: (inout Counts) -> Void) {
    guard let today = today(), today.issued else { return }
    var next = today.counts // on a new day, empty
    edit(&next)
    counts = next
    Kept.write("counts", counts)
    WidgetCenter.shared.reloadAllTimelines()
    tell()
  }
  /// Keeps a count, and with `from` starts its timer. One timer at a time: what the one before it ran goes into its quest's.
  func set(_ q: Quest, to n: Double, from: Date? = nil) {
    let was = today().flatMap { t in t.day.quests.first { $0.key == t.counts.timer?.key && $0.key != q.key }.map { ($0.key, t.count($0)) } }
    change {
      if let was { $0.put(was.0, was.1) }
      $0.put(q.key, n)
      $0.timer = from.map { .init(key: q.key, from: $0) }
    }
  }
  func start(_ q: Quest, at from: Date) { set(q, to: today()?.count(q) ?? 0, from: from) }
  func pause(_ q: Quest) { set(q, to: today()?.count(q) ?? 0) }

  // MARK: confirming

  func confirm(_ q: Quest) async -> Answer {
    pause(q)
    ring(at: nil, q, "", "")
    change { $0.waiting.insert(q.key) } // kept before it is sent: this app can be closed before there is an answer
    if let answer = await pay(q) { return answer }
    leave(q)
    return .waiting
  }

  /// What waits goes again: when the app opens and when the phone comes near. The server pays a quest once, however many
  /// times it is told.
  func retry() async {
    guard !retrying, let today = today(), today.issued else { return }
    retrying = true
    for q in today.day.quests where today.waits(q) { _ = await pay(q) }
    retrying = false
  }
  private var retrying = false

  /// The server first, then the phone. nil when neither can be reached.
  private func pay(_ q: Quest) async -> Answer? {
    let direct = await viaServer(q)
    let answer = if let direct { direct } else { await viaPhone(q) }
    settle(q, answer)
    if direct != nil { Task { await wake() } } // the phone catches up, and answers with the level and the days as they are now
    return answer
  }
  private func settle(_ q: Quest, _ answer: Answer?) {
    switch answer {
    case .paid, .done: change { $0.paid.insert(q.key) }
    case .waiting: change { $0.waiting.insert(q.key) } // the phone has it, and no signal
    case .refused: change { $0.waiting.remove(q.key) }
    case nil: break
    }
  }

  private func viaPhone(_ q: Quest) async -> Answer? {
    guard let answer = await ask(["confirm": q.id, "progress": q.goal]) else { return nil }
    if let json = answer["paid"] as? String, let paid = try? JSONDecoder().decode(Paid.self, from: Data(json.utf8)) { return won(q, paid) }
    if let why = answer["refused"] as? String { return .refused(why) }
    return answer["waiting"] == nil ? .done : .waiting
  }

  /// The fastest way, and the only one with the phone left at home.
  private func viaServer(_ q: Quest) async -> Answer? {
    guard let (request, body) = asked(q, within: 6), let (data, _) = try? await URLSession.shared.upload(for: request, from: body) else { return nil }
    return said(q, data)
  }
  /// Whether this watch can still ask the server by itself. The phone renews the pass each time its app opens.
  var hasPass: Bool { (wrist?.api.until ?? 0) > Date.now.timeIntervalSince1970 + 5 }
  /// The question for the server, with the pass while it lasts.
  private func asked(_ q: Quest, within: TimeInterval = 60) -> (URLRequest, Data)? {
    guard let api = wrist?.api, hasPass,
          let body = try? JSONSerialization.data(withJSONObject: ["questId": q.id, "progress": q.goal]) else { return nil }
    var request = URLRequest(url: api.url.appending(path: "functions/v1/confirm-quest"), timeoutInterval: within)
    request.httpMethod = "POST"
    request.allHTTPHeaderFields = ["content-type": "application/json", "apikey": api.key, "authorization": "Bearer \(api.token)"]
    return (request, body)
  }
  private func said(_ q: Quest, _ data: Data) -> Answer? {
    struct Reply: Decodable { let paid: Paid?, error: String? }
    guard let reply = try? JSONDecoder().decode(Reply.self, from: data) else { return nil }
    if let paid = reply.paid { return won(q, paid) }
    switch reply.error {
    case "already-confirmed": return .done
    case "day-closed": return .refused("That day is over. Today's quests are new.")
    default: return nil // a pass that was taken back, or a server in trouble
    }
  }

  private func won(_ q: Quest, _ paid: Paid) -> Answer {
    if let day = paid.day { change { $0.streak = day.streak } }
    prize = Prize(q: q, paid: paid)
    return .paid
  }

  // MARK: without signal

  /// Leaves the confirmation with the system, which sends it when there is signal, with this app closed too. The phone
  /// gets it as well, for when its app opens first or the pass ends before.
  private func leave(_ q: Quest) {
    WCSession.default.transferUserInfo(["confirm": q.id, "progress": q.goal])
    let file = URL.temporaryDirectory.appending(path: "\(q.id).json")
    guard let (request, body) = asked(q), (try? body.write(to: file)) != nil else { return }
    let task = left.uploadTask(with: request, fromFile: file)
    task.taskDescription = q.key
    task.resume()
  }
  static let LEFT = "confirm"
  @ObservationIgnored private lazy var left = URLSession(configuration: .background(withIdentifier: Self.LEFT), delegate: self, delegateQueue: .main)
  @ObservationIgnored private var replies: [Int: Data] = [:]
  /// Waits for what the system sent while this app was closed.
  func collect() async { while await !left.allTasks.isEmpty { try? await Task.sleep(for: .milliseconds(200)) } }

  // MARK: the tap on the wrist when a timer or a rest ends

  func ring(at end: Date?, _ q: Quest, _ title: String, _ body: String) {
    let center = UNUserNotificationCenter.current()
    center.removePendingNotificationRequests(withIdentifiers: ["live"])
    guard let end, end > .now else { return }
    let content = UNMutableNotificationContent()
    content.title = title; content.body = body; content.sound = .default; content.userInfo = ["quest": q.key]
    Task {
      guard (try? await center.requestAuthorization(options: [.alert, .sound])) == true, end > .now else { return }
      try? await center.add(UNNotificationRequest(identifier: "live", content: content, trigger: UNTimeIntervalNotificationTrigger(timeInterval: end.timeIntervalSinceNow, repeats: false)))
    }
  }
}

extension Store: WCSessionDelegate {
  nonisolated func session(_ s: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
    let kept = s.receivedApplicationContext
    Task { @MainActor in take(kept); await wake() }
  }
  nonisolated func sessionReachabilityDidChange(_ s: WCSession) { if s.isReachable { Task { @MainActor in await wake() } } }
  nonisolated func session(_ s: WCSession, didReceiveApplicationContext context: [String: Any]) { Task { @MainActor in take(context) } }
  nonisolated func session(_ s: WCSession, didReceiveUserInfo info: [String: Any]) { Task { @MainActor in take(info) } }
}

extension Store: UNUserNotificationCenterDelegate {
  /// What ends in front of the person is seen and felt on the quest's own screen. With the wrist down that screen may not
  /// be able to tap them, so the notice does, without its banner.
  nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions {
    let key = n.request.content.userInfo["quest"] as? String
    return await MainActor.run { path.last != key ? [.banner, .sound] : WKApplication.shared().applicationState == .active ? [] : [.sound] }
  }
  nonisolated func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
    let key = r.notification.request.content.userInfo["quest"] as? String
    await MainActor.run { if let key { path = [key] } }
  }
}

extension Store: URLSessionDataDelegate {
  nonisolated func urlSession(_ s: URLSession, dataTask task: URLSessionDataTask, didReceive data: Data) {
    MainActor.assumeIsolated { replies[task.taskIdentifier, default: Data()].append(data) }
  }
  nonisolated func urlSession(_ s: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    MainActor.assumeIsolated {
      let data = replies.removeValue(forKey: task.taskIdentifier)
      if let data, let q = today()?.day.quests.first(where: { $0.key == task.taskDescription }) { settle(q, said(q, data)) }
    }
  }
}
