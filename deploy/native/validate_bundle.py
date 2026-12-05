"""Validate an immutable web artifact before extraction (also on the server)."""
import hashlib
from pathlib import Path, PurePosixPath
import re
import sys
import tarfile


def validate(directory):
    bundle = Path(directory)
    commit = (bundle / 'COMMIT').read_text().strip()
    if not re.fullmatch(r'[0-9a-f]{40}', commit):
        raise ValueError('Invalid COMMIT')
    expected = (bundle / 'site.tar.gz.sha256').read_text()
    if not re.fullmatch(r'[0-9a-f]{64}  site.tar.gz\n?', expected):
        raise ValueError('Invalid checksum manifest')
    archive = bundle / 'site.tar.gz'
    if hashlib.sha256(archive.read_bytes()).hexdigest() != expected[:64]:
        raise ValueError('Checksum mismatch')
    names = set()
    with tarfile.open(archive, 'r:gz') as tar:
        for member in tar.getmembers():
            path = PurePosixPath(member.name)
            if path.is_absolute() or '..' in path.parts or not (member.isfile() or member.isdir()):
                raise ValueError('Unsafe archive entry')
            if member.isfile():
                name = str(path)
                if name not in ('index.html', 'favicon.svg') and not name.startswith('assets/'):
                    raise ValueError('Unexpected file')
                if name in names or member.size > 5_000_000:
                    raise ValueError('Duplicate or oversized file')
                names.add(name)
    if not {'index.html', 'favicon.svg'}.issubset(names) or not any(n.endswith('.js') for n in names):
        raise ValueError('Incomplete site')
    return commit


if __name__ == '__main__':
    print(validate(sys.argv[1]))
