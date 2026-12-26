// The day on the wrist: the heat, the four quests, and each of them being done (QuestScreen.swift).
import SwiftUI
import WatchConnectivity

@main struct RankbornWatch: App {
  @Environment(\.scenePhase) private var phase
  private let store = Store.shared

  var body: some Scene {
    WindowGroup { Home().environment(store) }
      .onChange(of: phase) { _, now in
        if now == .active { Task { await store.wake() } } else { store.tell() }
      }
      // The phone sent the day while the app was closed: the store takes it, and redraws the face.
      .backgroundTask(.watchConnectivity) {
        while WCSession.default.activationState != .activated || WCSession.default.hasContentPending { try? await Task.sleep(for: .milliseconds(200)) }
      }
      .backgroundTask(.urlSession(Store.LEFT)) { await store.collect() }
  }
}

struct Home: View {
  @Environment(Store.self) private var store

  var body: some View {
    @Bindable var store = store
    NavigationStack(path: $store.path) {
      TimelineView(.everyMinute) { time in // a minute shows a timer that runs, and midnight the next day
        if let today = store.today(at: time.date) { DayList(today: today, level: store.wrist?.level ?? 1, now: time.date) } else {
          Message(title: store.wrist == nil ? "Rankborn" : "A new day", text: "Open Rankborn on your phone, and the day's quest shows here.")
        }
      }
      .navigationDestination(for: String.self) { key in
        if let q = store.today()?.day.quests.first(where: { $0.key == key }) { QuestScreen(q: q) }
      }
      .containerBackground(Color.surface.gradient, for: .navigation)
    }
    .sheet(item: $store.prize, onDismiss: { store.path = [] }) { Reward(prize: $0) }
    .tint(store.prize?.hot == true ? .hot : .cold) // the sheet's way out is the system's, and takes it from here
    .onOpenURL { _ in if let next = store.today()?.next { store.path = [next.key] } }
  }
}

struct DayList: View {
  let today: Today, level: Int, now: Date

  var body: some View {
    List {
      HStack(spacing: 12) {
        ZStack {
          Arc(share: today.heat(at: now), width: 7)
          if today.day.quests.isEmpty { Image(systemName: "moon.fill") } else { Text("\(today.confirmed)/\(today.day.quests.count)").font(.system(.title3, weight: .bold)).monospacedDigit() }
        }
        .frame(width: 64, height: 64)
        VStack(alignment: .leading, spacing: 0) {
          Text("Level").font(.caption2).foregroundStyle(Color.ink2)
          Text("\(level)").font(.system(size: 34, weight: .bold)).monospacedDigit()
          Text(today.cleared ? "Day cleared" : today.streak == 0 ? "No streak yet" : "\(today.streak)-day streak").font(.caption2).foregroundStyle(Color.ink2).lineLimit(2).minimumScaleFactor(0.7)
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel("Level \(level). \(today.words.over): \(today.words.title), \(today.words.detail)")
      .listRowBackground(Color.clear)

      if today.day.quests.isEmpty {
        VStack(alignment: .leading) { Text(today.day.over).font(.headline); Text("\(today.day.title). \(today.day.detail).").foregroundStyle(Color.ink2) }.listRowBackground(Panel())
      }
      ForEach(today.day.quests, id: \.key) { q in
        NavigationLink(value: q.key) { Row(q: q, today: today, now: now) }
          .disabled(!today.issued || today.isDone(q))
          .listRowBackground(Panel())
      }
      if !today.issued && !today.day.quests.isEmpty { Text("They start when your phone opens the day.").font(.footnote).foregroundStyle(Color.ink2).listRowBackground(Color.clear) }
    }
  }
}

private struct Row: View {
  let q: Quest, today: Today, now: Date

  var body: some View {
    let done = today.isDone(q)
    VStack(alignment: .leading, spacing: 4) {
      HStack(alignment: .firstTextBaseline) {
        Text(q.name).font(.headline).foregroundStyle(done ? Color.ink2 : .ink)
        if done { Spacer(minLength: 4); Image(systemName: "checkmark").fontWeight(.bold) }
      }
      Text(today.waits(q) ? "Waiting for signal" : done ? "Done" : today.progress(q, at: now)).font(.footnote).foregroundStyle(Color.ink2).monospacedDigit()
      Heat(share: today.count(q, at: now) / q.goal)
    }
    .padding(.vertical, 6)
    .accessibilityElement(children: .combine)
  }
}

/// The app's panel, with two cut corners.
struct Panel: View {
  var body: some View { Cut().fill(Color.raise).overlay(Cut().stroke(Color.edge, lineWidth: 1)).padding(.vertical, 1) }
  private struct Cut: Shape {
    func path(in r: CGRect) -> Path {
      let c: CGFloat = 10
      return Path { p in
        p.addLines([.init(x: r.minX, y: r.minY), .init(x: r.maxX - c, y: r.minY), .init(x: r.maxX, y: r.minY + c), .init(x: r.maxX, y: r.maxY), .init(x: r.minX + c, y: r.maxY), .init(x: r.minX, y: r.maxY - c)])
        p.closeSubpath()
      }
    }
  }
}

struct Message: View {
  let title: String, text: String
  var body: some View {
    ScrollView {
      VStack(spacing: 8) {
        Arc(share: 1, width: 7).frame(width: 56, height: 56).accessibilityHidden(true)
        Text(title).font(.headline)
        Text(text).font(.footnote).foregroundStyle(Color.ink2).multilineTextAlignment(.center)
      }
      .frame(maxWidth: .infinity)
    }
  }
}
