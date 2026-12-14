"""Received-track and expanded Vakaros compressed-track limits."""

import gzip
import struct
import zlib
import zipfile
from io import BytesIO


MAX_ATTACHMENT_BYTES = 16 * 1024 * 1024
MAX_EXPANDED_BYTES = 160 * 1024 * 1024
_CHUNK_BYTES = 1024 * 1024


class TrackAttachmentTooLarge(ValueError):
    pass


class ExpandedTrackTooLarge(ValueError):
    pass


class InvalidTrackGzip(ValueError):
    pass


class InvalidTrackZip(ValueError):
    pass


def decompress_vakaros_gzip(content: bytes) -> bytes:
    if not content.startswith(b"\x1f\x8b"):
        raise InvalidTrackGzip("Vakaros gzip is corrupt or truncated")
    expanded = bytearray()
    try:
        with gzip.GzipFile(fileobj=BytesIO(content)) as stream:
            while True:
                chunk = stream.read(min(_CHUNK_BYTES, MAX_EXPANDED_BYTES - len(expanded) + 1))
                if not chunk:
                    break
                if len(expanded) + len(chunk) > MAX_EXPANDED_BYTES:
                    raise ExpandedTrackTooLarge("Expanded Vakaros track exceeds 160 MiB")
                expanded.extend(chunk)
    except (OSError, EOFError, zlib.error) as error:
        raise InvalidTrackGzip("Vakaros gzip is corrupt or truncated") from error
    return bytes(expanded)


def decompress_vakaros_vkx_zip(content: bytes) -> bytes:
    """Read the sole root-level VKX member without extracting archive paths."""
    if len(content) > MAX_ATTACHMENT_BYTES:
        raise TrackAttachmentTooLarge("Track attachment exceeds 16 MiB")
    try:
        with zipfile.ZipFile(BytesIO(content)) as archive:
            members = archive.infolist()
            if len(members) != 1:
                raise InvalidTrackZip("Vakaros VKX.ZIP must contain one VKX file")
            member = members[0]
            name = member.filename
            mode = (member.external_attr >> 16) & 0xF000
            if (
                not name or name in (".", "..") or "/" in name or "\\" in name
                or ":" in name or not name.lower().endswith(".vkx")
                or member.is_dir() or mode not in (0, 0x8000)
                or member.flag_bits & 1
                or member.compress_type != zipfile.ZIP_DEFLATED
            ):
                raise InvalidTrackZip("Vakaros VKX.ZIP contains an unsupported member")
            if member.file_size > MAX_EXPANDED_BYTES:
                raise ExpandedTrackTooLarge("Expanded Vakaros track exceeds 160 MiB")
            # ZipExtFile stops at the declared size, even if DEFLATE contains more
            # output. Validate its local header, then consume the complete stream.
            with archive.open(member):
                pass
            offset = member.header_offset
            if offset < 0 or offset + 30 > len(content):
                raise InvalidTrackZip("Vakaros VKX.ZIP has an invalid member header")
            header = struct.unpack_from("<IHHHHHIIIHH", content, offset)
            if (header[0] != 0x04034B50 or header[2] != member.flag_bits
                    or header[3] != member.compress_type):
                raise InvalidTrackZip("Vakaros VKX.ZIP has an invalid member header")
            start = offset + 30 + header[-2] + header[-1]
            end = start + member.compress_size
            if end > len(content):
                raise InvalidTrackZip("Vakaros VKX.ZIP has an invalid member header")
            expanded = bytearray()
            inflater = zlib.decompressobj(-zlib.MAX_WBITS)
            for position in range(start, end, _CHUNK_BYTES):
                compressed = content[position:min(position + _CHUNK_BYTES, end)]
                while compressed:
                    chunk = inflater.decompress(compressed, MAX_EXPANDED_BYTES - len(expanded) + 1)
                    if len(expanded) + len(chunk) > MAX_EXPANDED_BYTES:
                        raise ExpandedTrackTooLarge("Expanded Vakaros track exceeds 160 MiB")
                    expanded.extend(chunk)
                    compressed = inflater.unconsumed_tail
                if inflater.unused_data:
                    raise InvalidTrackZip("Vakaros VKX.ZIP contains trailing compressed data")
            tail = inflater.flush(MAX_EXPANDED_BYTES - len(expanded) + 1)
            if len(expanded) + len(tail) > MAX_EXPANDED_BYTES:
                raise ExpandedTrackTooLarge("Expanded Vakaros track exceeds 160 MiB")
            expanded.extend(tail)
            if not inflater.eof or len(expanded) != member.file_size or zlib.crc32(expanded) != member.CRC:
                raise InvalidTrackZip("Vakaros VKX.ZIP member does not match its metadata")
            return bytes(expanded)
    except (OSError, EOFError, RuntimeError, ValueError, NotImplementedError,
            zipfile.BadZipFile, zipfile.LargeZipFile, zlib.error) as error:
        if isinstance(error, (ExpandedTrackTooLarge, TrackAttachmentTooLarge)):
            raise
        raise InvalidTrackZip("Vakaros VKX.ZIP is corrupt or unsupported") from error
