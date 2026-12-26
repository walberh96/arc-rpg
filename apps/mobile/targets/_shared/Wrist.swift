// What the phone sends (apps/mobile/src/lib/wrist.ts), what this watch counted on top of it, and how both are drawn.
// The watch app and its face share it. The iPhone app is linked to this folder too, and has no use for it.
#if os(watchOS)
import SwiftUI

struct Quest: Codable {
  /// `id` is the server's, and empty until the day is issued. `key` tells one from another always.
  let id, key, name, about, amount: String
  let timed, hold: Bool
  /// `when` it was counted, on the phone, in milliseconds as JavaScript has them.
  let goal, progress, when: Double
  /// `waits`: the phone has it confirmed, and no signal to send it.
  let done, waits: Bool
  let set, load: Int
}

struct Day: Codable {
  let day, over, title, detail: String
  let streak: Int
  let quests: [Quest]
}

struct Wrist: Codable {
  let level: Int, xp: Double, rest: Double
  let days: [Day]
  let api: Api
  /// The way to the server without the phone: the person's pass, which lasts an hour.
  struct Api: Codable { let url: URL, key, token: String, until: Double }
}

/// What was done on this watch in one day, by quest.
struct Counts: Codable {
  var day = ""
  var at: [String: Double] = [:]
  var when: [String: Double] = [:]
  var timer: Running?
  var paid: Set<String> = []
  /// Confirmed, and not paid yet for want of signal.
  var waiting: Set<String> = []
  var streak: Int?
  struct Running: Codable, Equatable { let key: String, from: Date }
  mutating func put(_ key: String, _ n: Double) { at[key] = n; when[key] = Date.now.timeIntervalSince1970 * 1000 }
}

/// What the app and its face both read.
enum Kept {
  private static let box = UserDefaults(suiteName: "group.com.walberh96.rankborn") ?? .standard
  static func read<T: Decodable>(_ key: String) -> T? { box.data(forKey: key).flatMap { try? JSONDecoder().decode(T.self, from: $0) } }
  static func write(_ key: String, _ value: (some Encodable)?) { box.set(value.flatMap { try? JSONEncoder().encode($0) }, forKey: key) }
}

/// A day as it stands here: what the phone knew, and what was counted on this watch. The last one counted stands.
struct Today {
  let day: Day, counts: Counts, streak: Int
  /// False when it is a day the phone has not opened yet: its quests are known, and none can be done.
  let issued: Bool

  init?(_ wrist: Wrist?, _ counts: Counts, on now: Date) {
    guard let wrist, let first = wrist.days.first else { return nil }
    let here = now.formatted(Date.ISO8601FormatStyle(timeZone: .current).year().month().day())
    // A day once issued stays until the next one, as on the server: flying west brings no other back.
    guard let day = here <= first.day ? first : wrist.days.first(where: { $0.day == here }) else { return nil }
    self.day = day
    self.counts = counts.day == day.day ? counts : Counts(day: day.day)
    issued = day.day == first.day
    streak = self.counts.streak ?? day.streak
  }

  func isDone(_ q: Quest) -> Bool { q.done || counts.paid.contains(q.key) || counts.waiting.contains(q.key) }
  func waits(_ q: Quest) -> Bool { !counts.paid.contains(q.key) && (q.waits || counts.waiting.contains(q.key) && !q.done) }
  func count(_ q: Quest, at now: Date = .now) -> Double {
    if isDone(q) { return q.goal }
    let kept = counts.when[q.key] ?? 0 > q.when ? counts.at[q.key] ?? 0 : q.progress
    let ran = counts.timer.map { $0.key == q.key ? max(0, now.timeIntervalSince($0.from)) / 60 : 0 } ?? 0
    return min(q.goal, kept + ran)
  }
  /// The day's effort, 0 to 1: the only heat there is.
  func heat(at now: Date = .now) -> Double { day.quests.isEmpty ? 0 : day.quests.reduce(0) { $0 + count($1, at: now) / $1.goal } / Double(day.quests.count) }
  var confirmed: Int { day.quests.filter(isDone).count }
  var next: Quest? { day.quests.first { !isDone($0) } }
  var cleared: Bool { !day.quests.isEmpty && next == nil }

  var words: (over: String, title: String, detail: String) {
    if let q = next { return ("Next", q.name, progress(q)) }
    if cleared { return ("Day cleared", "\(streak)-day streak", "\(day.quests.count) quests done") }
    return (day.over, day.title, day.detail)
  }
  /// "20 of 40 reps", "12:34 of 33 min", or what it asks for while nothing is counted.
  func progress(_ q: Quest, at now: Date = .now) -> String {
    let n = count(q, at: now)
    return n == 0 ? q.amount : "\(q.timed ? clock(n) : String(Int(n.rounded()))) of \(q.amount)"
  }
}

/// Minutes as "14:05".
func clock(_ minutes: Double) -> String {
  let s = Int((minutes * 60).rounded())
  return "\(s / 60):\(String(format: "%02d", s % 60))"
}

// The tokens of docs/design/rankborn.css.
extension Color {
  init(_ hex: UInt) { self.init(red: Double(hex >> 16 & 255) / 255, green: Double(hex >> 8 & 255) / 255, blue: Double(hex & 255) / 255) }
  static let void = Color(0x060b17), surface = Color(0x0b1326), raise = Color(0x13203c), edge = Color(0x4f6fae)
  static let ink = Color(0xedf3ff), ink2 = Color(0xaabbd9), ember = Color(0x1c0d05), cold = Color(0x3f7bff), hot = Color(0xfff1b8)
}
/// The thermal ramp, cold to hot: today's effort and nothing else.
let ramp: [Gradient.Stop] = [(0, 0x3f7bff), (0.25, 0x7a6cff), (0.5, 0xd44fb0), (0.72, 0xff6a3d), (0.9, 0xffb02e), (1, 0xfff1b8)].map { .init(color: Color($0.1), location: $0.0) }
let hotFace = LinearGradient(colors: [Color(0xffd45e), Color(0xff9a2e), Color(0xff6a3d)], startPoint: .top, endPoint: .bottom)
func heatColour(_ share: Double) -> Color {
  let i = max(1, ramp.firstIndex { $0.location >= min(1, share) } ?? 1), a = ramp[i - 1], b = ramp[i]
  return a.color.mix(with: b.color, by: max(0, (share - a.location) / (b.location - a.location)), in: .device)
}

/// The mark's open arc, filled with the day's heat.
struct Arc: View {
  let share: Double, width: CGFloat
  /// The ramp over three quarters of the turn. In the open quarter it goes back to cold, for the round end at the start.
  private static let around = ramp.map { Gradient.Stop(color: $0.color, location: $0.location * 0.75) } + [.init(color: ramp[5].color, location: 0.87), .init(color: .cold, location: 0.88)]
  var body: some View {
    ZStack {
      Circle().trim(from: 0, to: 0.75).stroke(Color.edge.opacity(0.45), style: .init(lineWidth: width, lineCap: .round))
      if share > 0 {
        Circle().trim(from: 0, to: 0.75 * share)
          .stroke(AngularGradient(stops: Self.around, center: .center), style: .init(lineWidth: width, lineCap: .round))
      }
    }
    .rotationEffect(.degrees(180))
    .padding(width / 2)
  }
}

/// An effort as a bar: a quest's, or the day's. The track is a trough with an edge, so an empty one still shows.
struct Heat: View {
  let share: Double
  var body: some View {
    GeometryReader { g in
      LinearGradient(stops: ramp, startPoint: .leading, endPoint: .trailing).mask(alignment: .leading) { Rectangle().frame(width: g.size.width * min(1, share)) }
    }
    .frame(height: 7)
    .background(Color.void)
    .clipShape(.rect(cornerRadius: 2))
    .overlay(RoundedRectangle(cornerRadius: 2).strokeBorder(Color.edge, lineWidth: 1))
    .accessibilityHidden(true)
  }
}
#endif
