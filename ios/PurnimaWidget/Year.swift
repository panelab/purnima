import SwiftUI
import WidgetKit

private let calendar = Calendar(identifier: .gregorian)
private let months = ["Baisakh", "Jestha", "Asar", "Shrawan", "Bhadra", "Asoj",
                      "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra"]

private let nepaliMonths = ["बैशाख", "जेठ", "असार", "साउन", "भदौ", "असोज", "कात्तिक", "मंसिर", "पुस", "माघ", "फागुन", "चैत"]
private let nepaliWeek = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहिबार", "शुक्रबार", "शनिबार"]

private func digits(_ value: Int) -> String {
    String(String(value).compactMap { $0.wholeNumberValue.map { Array("०१२३४५६७८९")[$0] } })
}

enum DateMode { case both, english, nepali }

private func nepaliDate(_ date: Date) -> (month: Int, day: Int, year: Int)? {
    guard let url = Bundle.main.url(forResource: "months", withExtension: "txt"),
          let data = try? String(contentsOf: url, encoding: .utf8) else { return nil }
    let lines = data.split(separator: "\n")
    guard lines.count >= 2, let epoch = Int(lines[0]) else { return nil }
    let local = date.timeIntervalSince1970 + Double(calendar.timeZone.secondsFromGMT(for: date))
    var day = Int(floor(local / 86400)) - epoch
    guard day >= 0 else { return nil }
    for (index, digit) in lines[1].enumerated() {
        let length = 29 + (digit.wholeNumberValue ?? 0)
        if day < length { return (index % 12, day + 1, 1970 + index / 12) }
        day -= length
    }
    return nil
}

struct Day: TimelineEntry {
    let date: Date
    let detail: String
    let nepali: Bool
    let weekday: String
    let number: String
    let month: String

    init(_ date: Date, mode: DateMode) {
        self.date = date
        let bs = nepaliDate(date)
        nepali = mode == .nepali
        if nepali {
            weekday = nepaliWeek[calendar.component(.weekday, from: date) - 1]
            number = bs.map { digits($0.day) } ?? "–"
            month = bs.map { nepaliMonths[$0.month] } ?? "मिति उपलब्ध छैन"
            detail = bs.map { digits($0.year) } ?? ""
            return
        }
        if mode == .both, let bs {
            detail = "\(months[bs.month]) \(bs.day), \(bs.year)"
        } else {
            detail = String(calendar.component(.year, from: date))
        }
        let english = Locale(identifier: "en_US")
        weekday = date.formatted(.dateTime.locale(english).weekday(.wide))
        number = String(calendar.component(.day, from: date))
        month = date.formatted(.dateTime.locale(english).month(.wide))
    }
}

struct Days: TimelineProvider {
    let mode: DateMode
    func placeholder(in context: Context) -> Day { Day(.now, mode: mode) }
    func getSnapshot(in context: Context, completion: @escaping (Day) -> Void) { completion(Day(.now, mode: mode)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Day>) -> Void) {
        let start = calendar.startOfDay(for: .now)
        let days = (0..<8).map { Day(calendar.date(byAdding: .day, value: $0, to: start)!, mode: mode) }
        completion(Timeline(entries: days, policy: .atEnd))
    }
}

struct DateView: View {
    @Environment(\.widgetFamily) private var family
    let day: Day

    private var weekday: some View {
        Text(day.weekday.uppercased())
            .font(.system(size: 12, weight: .semibold))
            .tracking(day.nepali ? 0 : 1.4)
            .foregroundStyle(.white.opacity(0.72))
    }

    private var number: some View {
        Text(day.number)
            .font(.system(size: 100, weight: .medium, design: .rounded))
            .tracking(day.nepali ? 0 : -4)
            .minimumScaleFactor(0.4)
    }

    @ViewBuilder private var dates: some View {
        Text(day.month).font(.system(size: family == .systemMedium ? 24 : 17, weight: .semibold))
        if !day.detail.isEmpty {
            Text(day.detail).font(.system(size: family == .systemMedium ? 16 : 13, weight: .medium))
                .foregroundStyle(.white.opacity(0.72))
        }
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryCircular:
            VStack(spacing: 0) {
                Text(day.weekday.prefix(day.nepali ? 2 : 3).uppercased()).font(.caption2.bold())
                Text(day.number).font(.system(size: 24, weight: .semibold, design: .rounded))
            }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text("\(day.weekday.prefix(day.nepali ? 2 : 3)), \(day.month) \(day.number)").font(.headline)
                Text(day.detail).font(.subheadline)
            }
        default:
            Group {
                if family == .systemMedium {
                    HStack(spacing: 18) {
                        number.frame(maxWidth: .infinity)
                        VStack(alignment: .leading, spacing: 5) {
                            weekday
                            dates
                        }.layoutPriority(1)
                    }.padding(.horizontal, 6)
                } else {
                    VStack(spacing: 1) {
                        weekday.fixedSize(horizontal: false, vertical: true)
                        number.frame(maxHeight: .infinity)
                        VStack(spacing: 2) { dates }.fixedSize(horizontal: false, vertical: true)
                    }
                }
            }
            .foregroundStyle(.white)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel([day.weekday, day.month + " " + day.number, day.detail]
                .compactMap { $0 }.joined(separator: ", "))
        }
    }

    var body: some View {
        let background = Color(white: 0.065)
        Group {
            if #available(iOS 17, *) {
                content.containerBackground(for: .widget) { background }
            } else if family == .systemSmall || family == .systemMedium {
                content.padding(14).frame(maxWidth: .infinity, maxHeight: .infinity).background(background)
            } else { content }
        }.lineLimit(1).minimumScaleFactor(0.75)
    }
}

private func configuration(_ kind: String, _ mode: DateMode, _ title: String, _ summary: String) -> some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Days(mode: mode)) { DateView(day: $0) }
        .configurationDisplayName(title)
        .description(summary)
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
}

struct NepaliWidget: Widget {
    var body: some WidgetConfiguration {
        configuration("PurnimaNepali", .nepali, "नेपाली · Nepali", "विक्रम संवत् अनुसार आजको मिति।")
    }
}

struct EnglishWidget: Widget {
    var body: some WidgetConfiguration {
        configuration("PurnimaEnglish", .english, "English", "Today in the Gregorian calendar.")
    }
}

struct PurnimaWidget: Widget {
    var body: some WidgetConfiguration {
        configuration("PurnimaYear", .both, "Purnima · Today", "Today in the Gregorian and Bikram Sambat calendars.")
    }
}

// MARK: - The whole month

private let nepaliGregorianMonths = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"]
private let gregorianMonths = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
private let tithis = ["Pratipada", "Dwitiya", "Tritiya", "Chaturthi", "Panchami", "Shashthi", "Saptami", "Ashtami", "Navami", "Dashami", "Ekadashi", "Dwadashi", "Trayodashi", "Chaturdashi"]
private let nepaliTithis = ["प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पञ्चमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी"]

private func tithiName(_ tithi: Int, _ nepali: Bool) -> String {
    if tithi == 14 { return nepali ? "पूर्णिमा" : "Purnima" }
    if tithi == 29 { return nepali ? "औंसी" : "Aunsi" }
    return (nepali ? nepaliTithis : tithis)[tithi % 15]
}

/// BS months, tithis and public holidays from months.txt (assets/widgetData.ts says what each line is).
private struct MonthTable {
    struct Span { let first: Int, length: Int, month: Int, year: Int }

    let starts: [Int]
    let tithiFrom: Int
    let tithi: [UInt8]
    /// The number of the first tithi, the minute it began, and how many minutes each one lasts.
    let firstTithi: Int
    let tithiStart: Int
    let tithiLengths: [Int]
    let holidays: [Int: (en: String, ne: String)]

    static let shared = MonthTable()

    private init?() {
        guard let url = Bundle.main.url(forResource: "months", withExtension: "txt"),
              let data = try? String(contentsOf: url, encoding: .utf8) else { return nil }
        let lines = data.split(separator: "\n")
        guard lines.count >= 5, let epoch = Int(lines[0]), let from = Int(lines[2]) else { return nil }
        var starts = [epoch]
        for digit in lines[1] { starts.append(starts[starts.count - 1] + 29 + (digit.wholeNumberValue ?? 0)) }
        self.starts = starts
        tithiFrom = from
        tithi = Array(lines[3].utf8)
        let times = lines[4].split(separator: "|")
        guard times.count == 3, let firstTithi = Int(times[0]), let tithiStart = Int(times[1]) else { return nil }
        self.firstTithi = firstTithi
        self.tithiStart = tithiStart
        let packed = Array(times[2].utf8)
        tithiLengths = stride(from: 0, to: packed.count - 2, by: 3).map { Int(String(decoding: packed[$0..<$0 + 3], as: UTF8.self), radix: 36) ?? 0 }
        var holidays: [Int: (en: String, ne: String)] = [:]
        for line in lines.dropFirst(5) {
            let parts = line.split(separator: "|")
            if parts.count == 3, let day = Int(parts[0]) { holidays[from + day] = (String(parts[1]), String(parts[2])) }
        }
        self.holidays = holidays
    }

    func tithi(on day: Int) -> Int? {
        let i = day - tithiFrom
        guard tithi.indices.contains(i) else { return nil }
        return Int(String(UnicodeScalar(tithi[i])), radix: 36)
    }

    /// The tithi running at a moment, as the national Panchang times it.
    func tithi(at date: Date) -> (index: Int, start: Date, end: Date)? {
        let minute = Int(floor(date.timeIntervalSince1970 / 60))
        var at = tithiStart
        guard minute >= at else { return nil }
        for (i, length) in tithiLengths.enumerated() {
            if minute < at + length {
                return ((firstTithi + i) % 30, Date(timeIntervalSince1970: Double(at) * 60), Date(timeIntervalSince1970: Double(at + length) * 60))
            }
            at += length
        }
        return nil
    }

    func bikram(_ day: Int) -> Span? {
        guard let i = starts.lastIndex(where: { $0 <= day }), i < starts.count - 1 else { return nil }
        return Span(first: starts[i], length: starts[i + 1] - starts[i], month: i % 12, year: 1970 + i / 12)
    }
}

private let utc: Calendar = {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = TimeZone(identifier: "UTC")!
    return c
}()

private func gregorian(_ day: Int) -> MonthTable.Span {
    let date = Date(timeIntervalSince1970: Double(day) * 86400)
    let parts = utc.dateComponents([.year, .month, .day], from: date)
    return .init(first: day - parts.day! + 1, length: utc.range(of: .day, in: .month, for: date)!.count, month: parts.month! - 1, year: parts.year!)
}

struct MonthEntry: TimelineEntry {
    struct Cell { let number: String, other: String, tithi: String, off: Bool, today: Bool }

    let date: Date
    let bikram: Bool
    let devanagari: Bool
    var title = ""
    var other = ""
    var foot = ""
    /// Blank before the 1st and after the last day, in whole weeks.
    var cells: [Cell?] = []

    init(_ date: Date, bikram: Bool, devanagari: Bool) {
        self.date = date
        self.bikram = bikram
        self.devanagari = devanagari
        let num = { (v: Int) in devanagari ? digits(v) : String(v) }
        let today = Int(floor((date.timeIntervalSince1970 + Double(calendar.timeZone.secondsFromGMT(for: date))) / 86400))
        guard let table = MonthTable.shared, let bikramSpan = table.bikram(today) else { return }
        let month = bikram ? bikramSpan : gregorian(today)
        let last = month.first + month.length - 1
        let titleNames = bikram ? (devanagari ? nepaliMonths : months) : gregorianMonths
        title = "\(titleNames[month.month]) \(num(month.year))"
        if let a = bikram ? gregorian(month.first) : table.bikram(month.first), let b = bikram ? gregorian(last) : table.bikram(last) {
            let names = bikram ? (devanagari ? nepaliGregorianMonths : gregorianMonths) : months
            other = "\(names[a.month])\(a.year == b.year ? "" : " " + num(a.year)) / \(names[b.month]) \(num(b.year))"
        }
        let lead = ((month.first + 4) % 7 + 7) % 7
        cells = Array(repeating: nil, count: lead)
        for day in month.first...last {
            let far = bikram ? gregorian(day) : table.bikram(day)
            cells.append(Cell(number: num(day - month.first + 1), other: far.map { num(day - $0.first + 1) } ?? "",
                              tithi: table.tithi(on: day).map { tithiName($0, devanagari) } ?? "",
                              off: cells.count % 7 == 0 || cells.count % 7 == 6 || table.holidays[day] != nil, today: day == today))
        }
        while cells.count % 7 != 0 { cells.append(nil) }

        var parts: [String] = []
        if let t = table.tithi(on: today) {
            let paksha = t == 14 || t == 29 ? "" : (t < 15 ? (devanagari ? "शुक्ल " : "Shukla ") : (devanagari ? "कृष्ण " : "Krishna "))
            parts.append((devanagari ? "आज " : "Today, ") + paksha + tithiName(t, devanagari))
        }
        if let day = (today...last).first(where: { table.holidays[$0] != nil }), let h = table.holidays[day] {
            parts.append((day == today ? "" : num(day - month.first + 1) + " ") + (devanagari ? h.ne : h.en))
        }
        foot = parts.joined(separator: "  ·  ")
    }
}

struct MonthDays: TimelineProvider {
    let bikram: Bool
    let devanagari: Bool
    func placeholder(in context: Context) -> MonthEntry { MonthEntry(.now, bikram: bikram, devanagari: devanagari) }
    func getSnapshot(in context: Context, completion: @escaping (MonthEntry) -> Void) { completion(MonthEntry(.now, bikram: bikram, devanagari: devanagari)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<MonthEntry>) -> Void) {
        let start = calendar.startOfDay(for: .now)
        let days = (0..<8).map { MonthEntry(calendar.date(byAdding: .day, value: $0, to: start)!, bikram: bikram, devanagari: devanagari) }
        completion(Timeline(entries: days, policy: .atEnd))
    }
}

struct MonthView: View {
    @Environment(\.colorScheme) private var scheme
    let month: MonthEntry

    private var red: Color { scheme == .dark ? Color(red: 1, green: 0.48, blue: 0.52) : Color(red: 0.78, green: 0.06, blue: 0.18) }
    private var accent: Color { scheme == .dark ? Color(red: 0.23, green: 0.44, blue: 0.95) : Color(red: 0.11, green: 0.31, blue: 0.85) }
    private var week: [String] {
        month.devanagari ? ["आइत", "सोम", "मंगल", "बुध", "बिहि", "शुक्र", "शनि"] : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
    }

    private func dayCell(_ cell: MonthEntry.Cell) -> some View {
        VStack(spacing: 0) {
            Text(cell.number).font(.system(size: 16, weight: .medium))
                .foregroundStyle(cell.today ? .white : cell.off ? red : .primary)
                .frame(width: 32, height: 22)
                .background(cell.today ? accent : .clear, in: Capsule())
            Text(cell.other).font(.system(size: 9)).foregroundStyle(.secondary)
            Text(cell.tithi).font(.system(size: 9)).foregroundStyle(.secondary).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .combine)
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: 4) {
            VStack(alignment: .leading, spacing: 1) {
                Text(month.title).font(.system(size: 18, weight: .semibold))
                Text(month.other).font(.system(size: 12)).foregroundStyle(.secondary)
            }
            HStack(spacing: 0) {
                ForEach(0..<7, id: \.self) { i in
                    Text(week[i]).font(.system(size: 11)).foregroundStyle(i == 0 || i == 6 ? red : .secondary).frame(maxWidth: .infinity)
                }
            }
            ForEach(0..<(month.cells.count / 7), id: \.self) { row in
                HStack(spacing: 0) {
                    ForEach(0..<7, id: \.self) { column in
                        if let cell = month.cells[row * 7 + column] { dayCell(cell) } else { Color.clear }
                    }
                }
            }
            Text(month.foot).font(.system(size: 12)).foregroundStyle(.secondary)
        }.lineLimit(1)
    }

    var body: some View {
        if #available(iOS 17, *) {
            content.containerBackground(for: .widget) { Color(uiColor: .systemBackground) }
        } else {
            content.padding(14).background(Color(uiColor: .systemBackground))
        }
    }
}

private func monthConfiguration(_ kind: String, bikram: Bool, devanagari: Bool, _ title: String, _ summary: String) -> some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: MonthDays(bikram: bikram, devanagari: devanagari)) { MonthView(month: $0) }
        .configurationDisplayName(title)
        .description(summary)
        .supportedFamilies([.systemLarge])
}

struct NepaliMonthWidget: Widget {
    var body: some WidgetConfiguration {
        monthConfiguration("PurnimaNepaliMonth", bikram: true, devanagari: true, "नेपाली पात्रो · Nepali month", "तिथि र बिदासहित पूरा महिना।")
    }
}

struct NepaliEnglishMonthWidget: Widget {
    var body: some WidgetConfiguration {
        monthConfiguration("PurnimaNepaliEnglishMonth", bikram: true, devanagari: false, "Nepali month (English)", "The Bikram Sambat month in English with tithis and holidays.")
    }
}

struct EnglishMonthWidget: Widget {
    var body: some WidgetConfiguration {
        monthConfiguration("PurnimaEnglishMonth", bikram: false, devanagari: false, "English month", "The whole month with tithis and holidays.")
    }
}

// MARK: - The tithi now

private let nepal: Calendar = {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = TimeZone(identifier: "Asia/Kathmandu")!
    return c
}()

/// The tithi running now, its moon, when it ends and how far along it is. Times are Nepal's, as in the app.
struct TithiEntry: TimelineEntry {
    let date: Date
    let devanagari: Bool
    var day = ""
    var index = 0
    var name = ""
    var paksha = ""
    var until = ""
    var part = 0.0

    init(_ date: Date, devanagari: Bool) {
        self.date = date
        self.devanagari = devanagari
        let num = { (v: Int) in devanagari ? digits(v) : String(v) }
        guard let table = MonthTable.shared, let now = table.tithi(at: date) else {
            name = devanagari ? "तिथि उपलब्ध छैन" : "No tithi data"
            return
        }
        index = now.index
        name = tithiName(index, devanagari)
        let side = index < 15 ? (devanagari ? "शुक्ल पक्ष" : "Shukla paksha") : (devanagari ? "कृष्ण पक्ष" : "Krishna paksha")
        paksha = "\(side) · \(num(index % 15 + 1))/\(num(15))"
        part = date.timeIntervalSince(now.start) / now.end.timeIntervalSince(now.start)

        let end = nepal.dateComponents([.hour, .minute], from: now.end)
        let hour = end.hour!, minute = end.minute!, twelve = (hour + 11) % 12 + 1
        let later = !nepal.isDate(now.end, inSameDayAs: date)
        if devanagari {
            let time = (4..<12).contains(hour) ? "बिहान" : (12..<16).contains(hour) ? "दिउँसो" : (16..<19).contains(hour) ? "बेलुका" : "राति"
            until = "\(later ? "भोलि " : "")\(time) \(num(twelve)):\(minute < 10 ? "०" : "")\(num(minute)) सम्म"
        } else {
            until = "Until \(later ? "tomorrow, " : "")\(twelve):\(minute < 10 ? "0" : "")\(minute) \(hour < 12 ? "AM" : "PM")"
        }

        let today = Int(floor((date.timeIntervalSince1970 + Double(nepal.timeZone.secondsFromGMT(for: date))) / 86400))
        if let month = table.bikram(today) {
            let weekday = nepal.component(.weekday, from: date) - 1
            let week = devanagari ? nepaliWeek : ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
            day = "\(week[weekday]), \((devanagari ? nepaliMonths : months)[month.month]) \(num(today - month.first + 1))"
        }
    }
}

struct Tithis: TimelineProvider {
    let devanagari: Bool
    func placeholder(in context: Context) -> TithiEntry { TithiEntry(.now, devanagari: devanagari) }
    func getSnapshot(in context: Context, completion: @escaping (TithiEntry) -> Void) { completion(TithiEntry(.now, devanagari: devanagari)) }
    /// Every hour for the bar, and the very minute a tithi or the day changes.
    func getTimeline(in context: Context, completion: @escaping (Timeline<TithiEntry>) -> Void) {
        let now = Date.now
        var times = Set((0..<36).map { now.addingTimeInterval(Double($0) * 3600) })
        let end = now.addingTimeInterval(36 * 3600)
        var at = now
        while let next = MonthTable.shared?.tithi(at: at)?.end, next < end {
            times.insert(next)
            at = next
        }
        for n in 1...2 {
            let midnight = nepal.date(byAdding: .day, value: n, to: nepal.startOfDay(for: now))!
            if midnight < end { times.insert(midnight) }
        }
        completion(Timeline(entries: times.sorted().map { TithiEntry($0, devanagari: devanagari) }, policy: .atEnd))
    }
}

/// The full moon with its night side darkened: half the disc, and the ellipse of the terminator added or taken away.
private struct PhaseMoon: View {
    let tithi: Int

    private var night: Path {
        let angle = Double(tithi + 1) * 12 * .pi / 180
        // The lit edge is on the right while the moon grows.
        let side = tithi < 15 ? -1.0 : 1.0
        return Path { p in
            let steps = 48
            for i in 0...steps {
                let a = -Double.pi / 2 + Double.pi * Double(i) / Double(steps)
                let at = CGPoint(x: 0.5 + side * cos(a) / 2, y: 0.5 + sin(a) / 2)
                if i == 0 { p.move(to: at) } else { p.addLine(to: at) }
            }
            for i in 0...steps {
                let a = Double.pi / 2 - Double.pi * Double(i) / Double(steps)
                p.addLine(to: CGPoint(x: 0.5 - side * cos(angle) * cos(a) / 2, y: 0.5 + sin(a) / 2))
            }
            p.closeSubpath()
        }
    }

    var body: some View {
        if let path = Bundle.main.path(forResource: "moon", ofType: "png"), let image = UIImage(contentsOfFile: path) {
            Image(uiImage: image).resizable().scaledToFit()
                .overlay { GeometryReader { g in night.applying(.init(scaleX: g.size.width, y: g.size.height)).fill(.black.opacity(0.74)).blur(radius: g.size.width / 60) } }
                .clipShape(Circle())
                .accessibilityHidden(true)
        }
    }
}

struct TithiView: View {
    @Environment(\.widgetFamily) private var family
    @Environment(\.colorScheme) private var scheme
    let tithi: TithiEntry

    private var accent: Color { scheme == .dark ? Color(red: 0.56, green: 0.69, blue: 1) : Color(red: 0.11, green: 0.31, blue: 0.85) }

    private var bar: some View {
        GeometryReader { g in
            Capsule().fill(.primary.opacity(0.12))
                .overlay(alignment: .leading) { Capsule().fill(accent).frame(width: max(6, g.size.width * tithi.part)) }
        }.frame(height: 6)
    }

    @ViewBuilder private var content: some View {
        switch family {
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 1) {
                Text(tithi.name).font(.headline)
                Text(tithi.paksha).font(.caption)
                Text(tithi.until).font(.caption)
            }.frame(maxWidth: .infinity, alignment: .leading)
        case .systemSmall:
            VStack(alignment: .leading, spacing: 3) {
                PhaseMoon(tithi: tithi.index).frame(width: 48, height: 48)
                Spacer(minLength: 2)
                Text(tithi.day).font(.system(size: 11, weight: .semibold)).foregroundStyle(accent)
                Text(tithi.name).font(.system(size: 21, weight: .bold))
                Text(tithi.until).font(.system(size: 12)).foregroundStyle(.secondary)
                bar.padding(.top, 4)
            }.frame(maxWidth: .infinity, alignment: .leading)
        default:
            VStack(spacing: 12) {
                HStack(spacing: 12) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(tithi.day).font(.system(size: 12, weight: .semibold)).foregroundStyle(accent)
                        Text(tithi.name).font(.system(size: 27, weight: .bold))
                        Text(tithi.paksha).font(.system(size: 13)).foregroundStyle(.secondary)
                        Text(tithi.until).font(.system(size: 14, weight: .semibold))
                    }.frame(maxWidth: .infinity, alignment: .leading)
                    PhaseMoon(tithi: tithi.index).frame(width: 78, height: 78)
                }
                bar
            }
        }
    }

    var body: some View {
        Group {
            if #available(iOS 17, *) {
                content.containerBackground(for: .widget) { Color(uiColor: .systemBackground) }
            } else if family == .accessoryRectangular {
                content
            } else {
                content.padding(16).frame(maxWidth: .infinity, maxHeight: .infinity).background(Color(uiColor: .systemBackground))
            }
        }
        .lineLimit(1).minimumScaleFactor(0.7)
        .accessibilityElement(children: .combine)
    }
}

private func tithiConfiguration(_ kind: String, devanagari: Bool, _ title: String, _ summary: String) -> some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: Tithis(devanagari: devanagari)) { TithiView(tithi: $0) }
        .configurationDisplayName(title)
        .description(summary)
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular])
}

struct NepaliTithiWidget: Widget {
    var body: some WidgetConfiguration {
        tithiConfiguration("PurnimaNepaliTithi", devanagari: true, "आजको तिथि · Tithi", "अहिलेको तिथि र कहिलेसम्म।")
    }
}

struct EnglishTithiWidget: Widget {
    var body: some WidgetConfiguration {
        tithiConfiguration("PurnimaEnglishTithi", devanagari: false, "Today's tithi (English)", "The tithi running now and when it ends.")
    }
}

@main
struct PurnimaWidgets: WidgetBundle {
    var body: some Widget {
        NepaliWidget()
        EnglishWidget()
        PurnimaWidget()
        NepaliTithiWidget()
        EnglishTithiWidget()
        NepaliMonthWidget()
        NepaliEnglishMonthWidget()
        EnglishMonthWidget()
    }
}
