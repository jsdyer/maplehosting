from pathlib import Path
import sys
import unittest
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from maple_source import selection

class SelectionTests(unittest.TestCase):
    raw=b'1,example.org\n2,a.ca\n3,b.ca\n'
    def test_expansion_and_overlap(self):
        rows=selection(self.raw,dict(ranked_limit=1,additional={'Added':['a.ca','b.ca','new.example.ca']}))
        self.assertEqual(rows['a.ca']['groups'],['Tranco sample','Added'])
        self.assertEqual(rows['b.ca']['rank'],3)
        self.assertIsNone(rows['new.example.ca']['rank'])
    def test_bad_name_or_short_prefix(self):
        with self.assertRaises(ValueError):
            selection(self.raw,dict(ranked_limit=3,additional={}))
        with self.assertRaises(ValueError):
            selection(self.raw,dict(ranked_limit=1,additional={'Added':['a.ca/login']}))
