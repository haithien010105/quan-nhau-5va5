# Independent optional QR decoder for local verification; libzbar is not a runtime dependency.
import ctypes as c
import ctypes.util
import json
import sys
libname = ctypes.util.find_library('zbar')
if not libname:
    sys.exit(77)
z = c.CDLL(libname)
def bind(name, restype, *args):
    f = getattr(z, name); f.restype = restype; f.argtypes = list(args); return f
ptr = c.c_void_p
scanner_create = bind('zbar_image_scanner_create', ptr)
scanner_destroy = bind('zbar_image_scanner_destroy', None, ptr)
scanner_config = bind('zbar_image_scanner_set_config', c.c_int, ptr, c.c_int, c.c_int, c.c_int)
image_create = bind('zbar_image_create', ptr)
image_destroy = bind('zbar_image_destroy', None, ptr)
image_set_size = bind('zbar_image_set_size', None, ptr, c.c_uint, c.c_uint)
image_set_format = bind('zbar_image_set_format', None, ptr, c.c_ulong)
image_set_data = bind('zbar_image_set_data', None, ptr, ptr, c.c_ulong, ptr)
scan = bind('zbar_scan_image', c.c_int, ptr, ptr)
first = bind('zbar_image_first_symbol', ptr, ptr)
get_data = bind('zbar_symbol_get_data', ptr, ptr)
get_len = bind('zbar_symbol_get_data_length', c.c_uint, ptr)
scanner = scanner_create()
scanner_config(scanner, 0, 0, 1)
results = []
for rows in json.load(sys.stdin):
    scale, quiet = 5, 4
    size = len(rows); width = (size + quiet * 2) * scale
    pixels = bytearray([255]) * (width * width)
    for y, row in enumerate(rows):
        for x, dark in enumerate(row):
            if dark:
                for dy in range(scale):
                    offset = ((y + quiet) * scale + dy) * width + (x + quiet) * scale
                    pixels[offset:offset + scale] = bytes(scale)
    data = (c.c_ubyte * len(pixels)).from_buffer(pixels)
    image = image_create(); image_set_format(image, 0x30303859); image_set_size(image, width, width)
    image_set_data(image, c.cast(data, ptr), len(pixels), None)
    n = scan(scanner, image); symbol = first(image)
    results.append(c.string_at(get_data(symbol), get_len(symbol)).decode() if n > 0 and symbol else None)
    image_destroy(image)
scanner_destroy(scanner)
print(json.dumps(results))
