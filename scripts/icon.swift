// Draws a macOS input-source icon: a black rounded rectangle with the label in white,
// like Apple's "A" in the input menu.
//
// Not a template image, on purpose: in the Ctrl+Space switcher macOS draws the selected
// item by keeping only the light parts of the icon, white on the accent colour. A template
// (black + transparent) has no light parts and vanishes there; a white label survives.
//
//   swift icon.swift iconset <label> <PostScript font name> <out.iconset> [square|none]
//     ("none" writes fully transparent images, so the input menu shows only the name)
//   swift icon.swift png <label> <font> <pixels> <out.png>
//   swift icon.swift ico <label> <font> <out.ico>   (Windows/Keyman icon: 16 and 32 px, 32-bit BMP)
//
// Geometry is in points on a 16 pt canvas; every size is drawn from vectors, not scaled.
import AppKit
import CoreText

struct Style {
    // The maintainer's chosen style (measured from the old Chintamani icon): a full,
    // sharp-cornered black square; the label's ink at most 58% of the height and 72% of the
    // width, centred. (Apple's wide "A" box isn't available to third-party layouts.)
    static let canvas: CGFloat = 16
    static let rectWidth: CGFloat = 16
    static let rectHeight: CGFloat = 16
    static let radius: CGFloat = 0
    static let maxLabelHeight: CGFloat = 0.58   // of the square
    static let maxLabelWidth: CGFloat = 0.72
}

func render(label: String, fontName: String, pixels: Int, blank: Bool = false) -> NSBitmapImageRep {
    let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: pixels, pixelsHigh: pixels,
                               bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                               colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
    rep.size = NSSize(width: pixels, height: pixels)
    if blank { return rep }   // all pixels start transparent
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!
    let cg = ctx.cgContext
    let s = CGFloat(pixels) / Style.canvas
    cg.scaleBy(x: s, y: s)
    cg.setShouldAntialias(true)

    // Rounded rectangle
    let rect = CGRect(x: (Style.canvas - Style.rectWidth) / 2, y: (Style.canvas - Style.rectHeight) / 2,
                      width: Style.rectWidth, height: Style.rectHeight)
    cg.addPath(Style.radius > 0
        ? CGPath(roundedRect: rect, cornerWidth: Style.radius, cornerHeight: Style.radius, transform: nil)
        : CGPath(rect: rect, transform: nil))
    cg.setFillColor(NSColor.black.cgColor)
    cg.fillPath()

    // Label: treated as one graphic. Its exact outline (all glyphs together) is scaled to fit the
    // padded box and centred on the square; then, at this pixel size, the drawn white ink is
    // measured and nudged until its top/bottom and left/right margins are equal.
    let font: CTFont = fontName == "system"
        ? NSFont.systemFont(ofSize: 100, weight: .semibold) as CTFont
        : CTFontCreateWithName(fontName as CFString, 100, nil)
    let outline = labelPath(label, font)
    let ink = outline.boundingBoxOfPath
    let box = CGRect(x: rect.midX - rect.width * Style.maxLabelWidth / 2,
                     y: rect.midY - rect.height * Style.maxLabelHeight / 2,
                     width: rect.width * Style.maxLabelWidth, height: rect.height * Style.maxLabelHeight)
    let k = min(box.width / ink.width, box.height / ink.height)
    func drawLabel(nudge: CGPoint) {
        cg.saveGState()
        cg.translateBy(x: rect.midX - ink.midX * k + nudge.x / s, y: rect.midY - ink.midY * k + nudge.y / s)
        cg.scaleBy(x: k, y: k)
        cg.addPath(outline)
        cg.setFillColor(NSColor.white.cgColor)
        cg.fillPath()
        cg.restoreGState()
    }
    func clearAndFill() {
        cg.saveGState(); cg.setBlendMode(.copy)
        cg.setFillColor(NSColor.clear.cgColor); cg.fill(CGRect(x: 0, y: 0, width: Style.canvas, height: Style.canvas))
        cg.restoreGState()
        cg.addPath(Style.radius > 0
            ? CGPath(roundedRect: rect, cornerWidth: Style.radius, cornerHeight: Style.radius, transform: nil)
            : CGPath(rect: rect, transform: nil))
        cg.setFillColor(NSColor.black.cgColor)
        cg.fillPath()
    }
    var nudge = CGPoint.zero
    var best = (err: CGFloat.infinity, nudge: CGPoint.zero)
    for _ in 0..<6 {
        clearAndFill(); drawLabel(nudge: nudge); ctx.flushGraphics()
        let m = inkMargins(rep)                 // fractional pixel margins of the white ink
        let dx = (m.right - m.left) / 2, dy = (m.top - m.bottom) / 2   // CG y points up
        let err = abs(dx) + abs(dy)
        if err < best.err { best = (err, nudge) }
        if err < 0.05 { break }
        nudge = CGPoint(x: nudge.x + dx, y: nudge.y + dy)
    }
    clearAndFill(); drawLabel(nudge: best.nudge)
    ctx.flushGraphics()
    return rep
}


/// The outline of a label's glyphs, in font units at the given font's size, baseline at 0.
func labelPath(_ label: String, _ font: CTFont) -> CGPath {
    let line = CTLineCreateWithAttributedString(NSAttributedString(string: label, attributes: [.font: font]))
    let path = CGMutablePath()
    for run in CTLineGetGlyphRuns(line) as! [CTRun] {
        let runFont = (CTRunGetAttributes(run) as NSDictionary)[kCTFontAttributeName] as! CTFont
        let n = CTRunGetGlyphCount(run)
        var glyphs = [CGGlyph](repeating: 0, count: n), pos = [CGPoint](repeating: .zero, count: n)
        CTRunGetGlyphs(run, CFRange(location: 0, length: n), &glyphs)
        CTRunGetPositions(run, CFRange(location: 0, length: n), &pos)
        for i in 0..<n {
            if let g = CTFontCreatePathForGlyph(runFont, glyphs[i], nil) {
                path.addPath(g, transform: CGAffineTransform(translationX: pos[i].x, y: pos[i].y))
            }
        }
    }
    return path
}

/// Margins (in pixels, fractional from anti-aliasing) between the white ink and the image edges.
func inkMargins(_ rep: NSBitmapImageRep) -> (top: CGFloat, bottom: CGFloat, left: CGFloat, right: CGFloat) {
    let w = rep.pixelsWide, h = rep.pixelsHigh
    var rows = [CGFloat](repeating: 0, count: h), cols = [CGFloat](repeating: 0, count: w)
    for y in 0..<h { for x in 0..<w {
        let c = rep.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
        let v = (c.redComponent + c.greenComponent + c.blueComponent) / 3 * c.alphaComponent
        rows[y] = max(rows[y], v); cols[x] = max(cols[x], v)
    } }
    // Each edge: the empty rows/columns before the ink, plus the uncovered part of the first one.
    func margin(_ a: [CGFloat]) -> CGFloat {
        guard let i = a.firstIndex(where: { $0 > 0.02 }) else { return CGFloat(a.count) / 2 }
        return CGFloat(i) + (1 - a[i])
    }
    return (margin(rows), margin(Array(rows.reversed())), margin(cols), margin(Array(cols.reversed())))
}

func writeGlyphPDF(label: String, fontName: String, height: CGFloat, path: String) {
    let font: CTFont = fontName == "system"
        ? NSFont.systemFont(ofSize: 100, weight: .semibold) as CTFont
        : CTFontCreateWithName(fontName as CFString, 100, nil)
    let line = CTLineCreateWithAttributedString(
        NSAttributedString(string: label, attributes: [.font: font, .foregroundColor: NSColor.black.cgColor]))
    let ink = CTLineGetImageBounds(line, nil)
    let k = height / ink.height
    var box = CGRect(x: 0, y: 0, width: (ink.width * k).rounded(.up), height: height)
    let data = NSMutableData()
    let pdf = CGContext(consumer: CGDataConsumer(data: data as CFMutableData)!, mediaBox: &box, nil)!
    pdf.beginPDFPage(nil)
    pdf.translateBy(x: (box.width - ink.width * k) / 2 - ink.minX * k, y: -ink.minY * k)
    pdf.scaleBy(x: k, y: k)
    pdf.textPosition = .zero
    CTLineDraw(line, pdf)
    pdf.endPDFPage()
    pdf.closePDF()
    data.write(toFile: path, atomically: true)
}

func writeICO(label: String, fontName: String, sizes: [Int], path: String) {
    func le16(_ v: Int) -> [UInt8] { [UInt8(v & 0xff), UInt8((v >> 8) & 0xff)] }
    func le32(_ v: Int) -> [UInt8] { le16(v & 0xffff) + le16((v >> 16) & 0xffff) }
    var images: [[UInt8]] = []
    for n in sizes {
        let rep = render(label: label, fontName: fontName, pixels: n)
        var img = le32(40) + le32(n) + le32(n * 2) + le16(1) + le16(32) + le32(0) + le32(0)
            + le32(0) + le32(0) + le32(0) + le32(0)            // BITMAPINFOHEADER, height doubled
        for y in (0..<n).reversed() {                           // bottom-up BGRA
            for x in 0..<n {
                let c = rep.colorAt(x: x, y: y)!.usingColorSpace(.deviceRGB)!
                let a = c.alphaComponent
                func ch(_ v: CGFloat) -> UInt8 { UInt8(max(0, min(255, (v * 255).rounded()))) }
                img += [ch(c.blueComponent), ch(c.greenComponent), ch(c.redComponent), ch(a)]
            }
        }
        let maskRow = ((n + 31) / 32) * 4
        img += [UInt8](repeating: 0, count: maskRow * n)        // AND mask: all opaque via alpha
        images.append(img)
    }
    var out = le16(0) + le16(1) + le16(images.count)
    var offset = 6 + 16 * images.count
    for (n, img) in zip(sizes, images) {
        out += [UInt8(n % 256), UInt8(n % 256), 0, 0] + le16(1) + le16(32) + le32(img.count) + le32(offset)
        offset += img.count
    }
    for img in images { out += img }
    FileManager.default.createFile(atPath: path, contents: Data(out))
}

func write(_ rep: NSBitmapImageRep, _ path: String) {
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
}

let a = CommandLine.arguments
switch a[1] {
case "iconset":
    let (label, font, dir) = (a[2], a[3], a[4])
    let blank = a.count > 5 && a[5] == "none"
    try? FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
    for pt in [16, 32, 128, 256, 512] {
        write(render(label: label, fontName: font, pixels: pt, blank: blank), "\(dir)/icon_\(pt)x\(pt).png")
        write(render(label: label, fontName: font, pixels: pt * 2, blank: blank), "\(dir)/icon_\(pt)x\(pt)@2x.png")
    }
case "glyphpdf":
    // Black label on transparent, cropped to its ink, like Apple's CustomIcon PDFs
    // (e.g. AinuIM's Ainu@2x.pdf, 28 x 36): macOS draws its own rounded box around it.
    writeGlyphPDF(label: a[2], fontName: a[3], height: 36, path: a[4])
case "ico":
    writeICO(label: a[2], fontName: a[3], sizes: [16, 32], path: a[4])
case "png":
    write(render(label: a[2], fontName: a[3], pixels: Int(a[4])!), a[5])
default:
    fatalError("usage")
}
