"""Exercise the external flight monitor with the same Node version as the recorder."""
from pathlib import Path
import subprocess
import unittest


class FlightRecorderTest(unittest.TestCase):
    def test_flight_clock(self):
        root = Path(__file__).resolve().parents[2]
        subprocess.run(["node", "--test", "scripts/qualification/watch-flight.test.mjs"],
                       cwd=root, check=True, timeout=30)
