"""Generate fixture EPUBs into tests/fixtures/out/. Usage: python3 -I make_epubs.py"""
import os, random, struct, zipfile, zlib

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out")
WORDS = ("the old keeper climbed the stair each evening and lit the lantern while the sea "
         "rolled grey beneath a quiet sky gulls wheeled over the harbour and the town slept "
         "in the long shadow of the cliff he remembered his father and the ships that never "
         "returned the wind carried salt and rain against the glass").split()

def png(w, h, rgb):
    raw = b"".join(b"\x00" + bytes(rgb) * w for _ in range(h))
    def chunk(t, d):
        c = t + d
        return struct.pack(">I", len(d)) + c + struct.pack(">I", zlib.crc32(c) & 0xffffffff)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND", b""))

def paragraphs(rng, n):
    out = []
    for _ in range(n):
        ws = [rng.choice(WORDS) for _ in range(rng.randint(60, 110))]
        s = " ".join(ws)
        out.append(s[0].upper() + s[1:] + ".")
    return out

def make(name, title, cover=True, css="", chapters=3, paras=14, seed=1):
    rng = random.Random(seed)
    path = os.path.join(OUT, name)
    with zipfile.ZipFile(path, "w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"), "application/epub+zip", compress_type=zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>', compress_type=zipfile.ZIP_DEFLATED)
        items, spine, navlis = [], [], []
        if css:
            z.writestr("OEBPS/style.css", css)
            items.append('<item id="css" href="style.css" media-type="text/css"/>')
        link = '<link rel="stylesheet" href="style.css"/>' if css else ""
        for i in range(1, chapters + 1):
            body = "".join(f"<p>{p}</p>" for p in paragraphs(rng, paras))
            if i == 1:
                body = "<p>Lantern light fell across the zorblax page.</p>" + body
            z.writestr(f"OEBPS/ch{i}.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>Chapter {i}</title>{link}</head><body><h1>Chapter {i}</h1>{body}</body></html>', compress_type=zipfile.ZIP_DEFLATED)
            items.append(f'<item id="ch{i}" href="ch{i}.xhtml" media-type="application/xhtml+xml"/>')
            spine.append(f'<itemref idref="ch{i}"/>')
            navlis.append(f'<li><a href="ch{i}.xhtml">Chapter {i}</a></li>')
        z.writestr("OEBPS/nav.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc"><ol>{"".join(navlis)}</ol></nav></body></html>')
        items.append('<item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>')
        meta_cover = ""
        if cover:
            z.writestr("OEBPS/cover.png", png(60, 90, (120, 90, 60)))
            items.append('<item id="cover" href="cover.png" media-type="image/png" properties="cover-image"/>')
            meta_cover = '<meta name="cover" content="cover"/>'
        z.writestr("OEBPS/content.opf", f'<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="uid"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="uid">urn:fixture:{name}</dc:identifier><dc:title>{title}</dc:title><dc:creator>A. Tester</dc:creator><dc:language>en</dc:language><meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>{meta_cover}</metadata><manifest>{"".join(items)}</manifest><spine>{"".join(spine)}</spine></package>')

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    make("basic.epub", "The Lantern Keeper")
    make("nocover.epub", "A Book Without Cover", cover=False, seed=2)
    make("whitecss.epub", "Loud Publisher", css="body{background:#fff;color:#00f;font-family:'Comic Sans MS'} p{color:#00f;background:#fff}", seed=3)
    with open(os.path.join(OUT, "corrupt.epub"), "wb") as f:
        f.write(random.Random(9).randbytes(5000))
    print("ok")
