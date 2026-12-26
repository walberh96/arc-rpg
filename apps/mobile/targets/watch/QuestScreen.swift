// One quest on the wrist: a tap adds a set or runs the timer, and when the count is in the screen turns hot and confirms.
import SwiftUI
import WatchKit

struct QuestScreen: View {
  @Environment(Store.self) private var store
  @Environment(\.dismiss) private var dismiss
  let q: Quest

  @State private var size = 1.0
  @State private var rest: Date?
  @State private var past: [Double] = [] // the sets added here
  @State private var busy = false
  @State private var note: String?

  private var from: Date? { store.counts.timer?.key == q.key ? store.counts.timer?.from : nil }
  /// When what runs ends: the timer, or the rest between two sets.
  private var end: Date? { from.map { $0.addingTimeInterval((q.goal - (store.today()?.count(q, at: $0) ?? 0)) * 60) } ?? rest }

  var body: some View {
    TimelineView(.periodic(from: .now, by: end == nil ? 60 : 0.5)) { time in
      let now = max(time.date, .now), n = store.today()?.count(q, at: now) ?? 0, ready = n >= q.goal - 1e-9
      VStack(spacing: 2) {
        Spacer(minLength: 0)
        Text(q.timed ? (lead(now).map(String.init) ?? clock(n)) : "\(Int(n.rounded()))")
          .font(.system(size: 72, weight: .bold)).monospacedDigit().minimumScaleFactor(0.5).lineLimit(1)
          .frame(maxHeight: 72)
        Text("of \(q.amount)").font(.headline).monospacedDigit()
        Text(hint(n, ready, now)).font(.footnote).foregroundStyle(ready ? Color.ember : .ink2).multilineTextAlignment(.center).lineLimit(2).minimumScaleFactor(0.6)
        Spacer(minLength: 2)
        HStack(spacing: 6) {
          if !q.timed && !past.isEmpty && !busy {
            Button("Undo", systemImage: "arrow.uturn.backward") { store.set(q, to: max(0, n - past.removeLast())); rest(until: nil); WKInterfaceDevice.current().play(.click) }
              .labelStyle(.iconOnly).buttonStyle(Key(kind: .quiet, hot: ready)).frame(width: 48)
          }
          Button { ready ? confirm() : q.timed ? toggle() : resting(now) ? rest(until: nil) : add() } label: { Text(label(ready, now)).lineLimit(1).minimumScaleFactor(0.7) }
            .buttonStyle(Key(kind: resting(now) && !ready ? .quiet : .main, hot: ready))
            .handGestureShortcut(.primaryAction)
            .disabled(busy)
        }
      }
      .padding(.horizontal, 6).padding(.bottom, 10)
      .foregroundStyle(ready ? Color.ember : .ink)
      .navigationTitle { Text(q.name).foregroundStyle(ready ? Color.ember : .ink) }
      .containerBackground(for: .navigation) { back(n / q.goal, ready) }
      .toolbarColorScheme(ready ? .light : .dark, for: .navigationBar) // the time and the way back, on the hot screen
    }
    .ignoresSafeArea(edges: .bottom)
    .focusable(!q.timed)
    .digitalCrownRotation($size, from: step, through: max(step, q.goal), by: step, sensitivity: .low, isContinuous: false)
    .onAppear { size = Double(q.set) }
    .task(id: end) { await finish() }
    .alert(note ?? "", isPresented: Binding(get: { note != nil }, set: { if !$0 { note = nil } })) { Button("OK") { if store.today()?.isDone(q) != false { dismiss() } } }
  }

  private func resting(_ now: Date) -> Bool { rest.map { $0 > now } ?? false }
  /// The seconds left to get in position before a hold starts.
  private func lead(_ now: Date) -> Int? { from.flatMap { $0 > now ? Int($0.timeIntervalSince(now).rounded(.up)) : nil } }

  private func label(_ ready: Bool, _ now: Date) -> String {
    if busy { return "Confirming…" }
    if ready { return "Confirm" }
    if q.timed { return from == nil ? ((store.today()?.count(q) ?? 0) > 0 ? "Go on" : "Start") : "Pause" }
    return resting(now) ? "Skip rest" : "Add \(set)"
  }
  private func hint(_ n: Double, _ ready: Bool, _ now: Date) -> String {
    if ready { return "The \(q.timed ? "time" : "count") is in." }
    if q.timed { return lead(now) != nil ? "Get in position" : q.about }
    if let rest, rest > now { return "Rest \(clock(rest.timeIntervalSince(now) / 60))" }
    return n == 0 && q.load > 0 ? "A weight you could lift \(q.load) times" : "The crown sizes the set"
  }
  private var step: Double { q.goal >= 50 ? 5 : 1 }
  private var set: Int { min(Int(size.rounded()), Int(q.goal - (store.today()?.count(q) ?? 0))) }

  private func add() {
    let n = store.today()?.count(q) ?? 0, to = n + Double(set)
    past.append(to - n)
    store.set(q, to: to)
    WKInterfaceDevice.current().play(to >= q.goal ? .success : .click)
    rest(until: to >= q.goal ? nil : .now.addingTimeInterval(store.wrist?.rest ?? 45))
  }
  private func rest(until: Date?) {
    rest = until
    store.ring(at: until, q, "Next set", "The rest is over. \(q.name).")
  }
  private func toggle() {
    if from != nil { store.pause(q); store.ring(at: nil, q, "", ""); WKInterfaceDevice.current().play(.stop); return }
    store.start(q, at: .now.addingTimeInterval(q.hold ? 3 : 0)) // time to get in position
    store.ring(at: end, q, "\(q.amount) in", "\(q.name): confirm it.")
    WKInterfaceDevice.current().play(.start)
  }
  /// Waits here for the end of what runs, and lets it be felt. With the app away the notice does it.
  private func finish() async {
    guard let end else { return }
    if end > .now { guard (try? await Task.sleep(for: .seconds(end.timeIntervalSinceNow))) != nil else { return } }
    if from != nil { store.pause(q); WKInterfaceDevice.current().play(.success) } else { rest = nil; WKInterfaceDevice.current().play(.start) }
  }
  private func confirm() {
    busy = true
    Task {
      let answer = await store.confirm(q)
      busy = false
      switch answer {
      case .paid: WKInterfaceDevice.current().play(.success) // the reward opens over everything, from the first screen
      case .done: dismiss()
      case .waiting: WKInterfaceDevice.current().play(.success); note = "Saved on your watch. \(store.hasPass ? "There is no signal: the System pays when it is back, and it has to be before midnight." : "Open Rankborn on your phone before midnight, and the System pays it.")"
      case .refused(let why): WKInterfaceDevice.current().play(.failure); note = why
      }
    }
  }

  /// The heat rises from the foot of the screen with the count.
  private func back(_ share: Double, _ ready: Bool) -> some View {
    ZStack(alignment: .bottom) {
      Color.surface
      if ready { hotFace } else if share > 0 {
        LinearGradient(colors: [heatColour(share).opacity(0.65), heatColour(share).opacity(0)], startPoint: .bottom, endPoint: .top).scaleEffect(y: 0.25 + 0.75 * share, anchor: .bottom)
      }
    }
  }
}

/// The app's button: ink on the cold screens, dark on the hot ones.
struct Key: ButtonStyle {
  enum Kind { case main, quiet }
  let kind: Kind, hot: Bool
  @Environment(\.isEnabled) private var enabled
  func makeBody(configuration: Configuration) -> some View {
    let ink: Color = hot ? .ember : .ink
    configuration.label.font(.headline).padding(.horizontal, 6)
      .frame(maxWidth: .infinity, minHeight: 44)
      .foregroundStyle(kind == .main ? (hot ? .hot : .void) : ink)
      .background(kind == .main ? ink : .clear, in: .rect(cornerRadius: 4))
      .overlay(RoundedRectangle(cornerRadius: 4).strokeBorder(ink, lineWidth: 1.5))
      .opacity(configuration.isPressed ? 0.7 : enabled ? 1 : 0.6)
  }
}

/// What the System paid: the largest thing that happened, and the rest under it.
struct Reward: View {
  @Environment(\.dismiss) private var dismiss
  let prize: Prize
  private var q: Quest { prize.q }
  private var paid: Paid { prize.paid }
  private static let stat = ["str": "Strength", "cor": "Core", "agi": "Agility", "sta": "Stamina"]

  private var hero: (label: String, figure: String, under: String) {
    if let level = paid.levels.last { return ("Level", "\(level)", "\(paid.points) stat points to place, on your phone") }
    if let day = paid.day { return ("Day cleared", "\(day.streak)", "day streak") }
    return (q.name, "+\(paid.xp)", "XP")
  }
  var body: some View {
    let hot = prize.hot, stat = Self.stat[paid.stat] ?? ""
    ScrollView {
      VStack(spacing: 2) {
        Text(hero.label).font(.headline)
        Text(hero.figure).font(.system(size: 54, weight: .bold)).monospacedDigit().minimumScaleFactor(0.5).lineLimit(1).frame(height: 54)
        Text(hero.under).font(.headline).multilineTextAlignment(.center)
        VStack(spacing: 3) {
          if hot { line("XP", "+\(paid.xp)") }
          if let rose = paid.statRose { line("\(stat) rose to", "\(rose)") } else { line(stat, paid.statGain > 0 ? "+\(Int((paid.statGain * 100).rounded()))%" : "stays") }
          if !paid.levels.isEmpty, let day = paid.day { line("Day cleared", "\(day.streak) days") }
        }
        .font(.footnote).padding(.vertical, 6)
        Button("Done") { dismiss() }.buttonStyle(Key(kind: .main, hot: hot)).handGestureShortcut(.primaryAction)
      }
      .padding(.horizontal, 10)
    }
    .foregroundStyle(hot ? Color.ember : .ink)
    .toolbarColorScheme(hot ? .light : .dark, for: .navigationBar) // the time
    .presentationBackground { if hot { hotFace } else { Color.surface } }
  }
  private func line(_ l: String, _ r: String) -> some View { HStack { Text(l); Spacer(); Text(r).fontWeight(.semibold).monospacedDigit() }.accessibilityElement(children: .combine) }
}
