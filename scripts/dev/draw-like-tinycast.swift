// Draws an SVG the way Tinycast does. Build: swiftc -O scripts/dev/draw-like-tinycast.swift -o <out>; run: <out> in.svg C8C8C8|131313 out.png
import AppKit

let a = CommandLine.arguments
let img = NSImage(data: try! Data(contentsOf: URL(fileURLWithPath: a[1])))!
let s = img.size, k: CGFloat = 2
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: Int(s.width*k), pixelsHigh: Int(s.height*k), bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
rep.size = s
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let v = UInt32(a[2], radix: 16)!
NSColor(srgbRed: CGFloat(v>>16 & 255)/255, green: CGFloat(v>>8 & 255)/255, blue: CGFloat(v & 255)/255, alpha: 1).setFill()
NSRect(origin: .zero, size: s).fill()
img.draw(in: NSRect(origin: .zero, size: s))
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[3]))
