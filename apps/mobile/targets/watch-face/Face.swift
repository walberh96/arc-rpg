// The watch face: the day's heat as a ring with the quests confirmed, and the next one. Seven days are written ahead,
// so at midnight it turns to the next day's quests by itself.
import SwiftUI
import WidgetKit

struct Entry: TimelineEntry { let date: Date, today: Today? }

struct Provider: TimelineProvider {
  private func entry(_ date: Date) -> Entry { Entry(date: date, today: Today(Kept.read("wrist"), Kept.read("counts") ?? Counts(), on: date)) }
  func placeholder(in context: Context) -> Entry { Entry(date: .now, today: nil) }
  func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(entry(.now)) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
    let midnight = Calendar.current.startOfDay(for: .now)
    let days = (1..<7).compactMap { Calendar.current.date(byAdding: .day, value: $0, to: midnight) }
    completion(Timeline(entries: ([.now] + days).map(entry), policy: .atEnd))
  }
}

struct FaceView: View {
  @Environment(\.widgetFamily) private var family
  let entry: Entry

  private var words: (over: String, title: String, detail: String) { entry.today?.words ?? ("Rankborn", "Open the app", "on your phone first") }
  private var heat: Double { entry.today?.heat(at: entry.date) ?? 0 }
  private var count: String { entry.today.map { $0.day.quests.isEmpty ? "" : "\($0.confirmed)/\($0.day.quests.count)" } ?? "" }

  var body: some View {
    Group {
      switch family {
      case .accessoryInline: Text("\(words.title), \(words.detail)")
      case .accessoryCorner:
        mark.font(.system(size: 20, weight: .bold))
          .widgetLabel { Gauge(value: heat) { Text(words.title) }.tint(Gradient(stops: ramp)) }
      case .accessoryRectangular:
        VStack(alignment: .leading, spacing: 2) {
          Text(words.title).font(.headline).widgetAccentable().minimumScaleFactor(0.7)
          HStack { Text(words.detail).minimumScaleFactor(0.8); Spacer(minLength: 4); Text(count).fontWeight(.semibold).monospacedDigit() }.font(.caption)
          if !count.isEmpty { Heat(share: heat) }
        }.lineLimit(1)
      default: ZStack { Arc(share: heat, width: 5).widgetAccentable(); mark.font(.system(size: 16, weight: .bold)) }
      }
    }
    .containerBackground(.clear, for: .widget)
    .accessibilityElement(children: .ignore)
    .accessibilityLabel("\(count.isEmpty ? "" : "\(count.replacing("/", with: " of ")) quests done. ")\(words.over): \(words.title), \(words.detail)")
  }
  /// The quests confirmed, the moon of a rest day, or the phone, where it starts.
  @ViewBuilder private var mark: some View {
    if count.isEmpty { Image(systemName: entry.today == nil ? "iphone" : "moon.fill") } else { Text(count).monospacedDigit().widgetCurvesContent() }
  }
}

@main struct RankbornFace: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "today", provider: Provider()) { FaceView(entry: $0) }
      .configurationDisplayName("Today's quest")
      .description("The day's heat and the next quest.")
      .supportedFamilies([.accessoryCircular, .accessoryCorner, .accessoryInline, .accessoryRectangular])
  }
}
