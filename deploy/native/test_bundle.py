import hashlib
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from validate_bundle import validate


class BundleTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'COMMIT').write_text('a' * 40 + '\n')

    def bundle(self, extra=None):
        path = self.root / 'site.tar.gz'
        with tarfile.open(path, 'w:gz') as tar:
            for name in ['index.html', 'favicon.svg', 'assets/app.js'] + ([extra] if extra else []):
                info = tarfile.TarInfo(name)
                info.size = 1
                tar.addfile(info, io.BytesIO(b'x'))
        (self.root / 'site.tar.gz.sha256').write_text(hashlib.sha256(path.read_bytes()).hexdigest() + '  site.tar.gz\n')

    def test_valid_bundle(self):
        self.bundle()
        self.assertEqual(validate(self.root), 'a' * 40)

    def test_checksum_mismatch(self):
        self.bundle()
        (self.root / 'site.tar.gz').write_bytes(b'changed')
        with self.assertRaisesRegex(ValueError, 'Checksum'):
            validate(self.root)

    def test_path_traversal(self):
        self.bundle('../escape')
        with self.assertRaisesRegex(ValueError, 'Unsafe'):
            validate(self.root)

    def test_env_is_never_shipped(self):
        self.bundle('.env')
        with self.assertRaisesRegex(ValueError, 'Unexpected'):
            validate(self.root)

    def test_symlink_is_rejected(self):
        path = self.root / 'site.tar.gz'
        with tarfile.open(path, 'w:gz') as tar:
            info = tarfile.TarInfo('assets/link'); info.type = tarfile.SYMTYPE; info.linkname = '/etc/passwd'
            tar.addfile(info)
        (self.root / 'site.tar.gz.sha256').write_text(hashlib.sha256(path.read_bytes()).hexdigest() + '  site.tar.gz\n')
        with self.assertRaisesRegex(ValueError, 'Unsafe'):
            validate(self.root)
