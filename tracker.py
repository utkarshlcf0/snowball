"""Snowball — single-user practice log. Run with python3 tracker.py."""
import json
import sqlite3
import webbrowser
import zipfile
from contextlib import closing
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent
DB = ROOT / 'snowball.sqlite3'
SHEET = ROOT / 'striver_a2z_tracker_updated.ods'
ADDRESS = '127.0.0.1:8765'


def read_sheet(path):
    with zipfile.ZipFile(path) as archive:
        sheet = ET.fromstring(archive.read('content.xml')).find('.//{*}table')
    for row in sheet.findall('.//{*}table-row')[1:]:
        values = []
        for cell in row:
            repeat = int(cell.get('{urn:oasis:names:tc:opendocument:xmlns:table:1.0}number-columns-repeated', 1))
            values.extend([''.join(cell.itertext()).strip()] * min(11, repeat))
        if values and values[0]:
            yield values[:11]


def initialize(db, sheet=SHEET):
    db.execute('PRAGMA foreign_keys=ON')
    if db.execute('PRAGMA user_version').fetchone()[0]:
        return
    with db:
        db.execute('BEGIN IMMEDIATE')
        db.execute("""CREATE TABLE problems(
            id INTEGER PRIMARY KEY, step INTEGER, title TEXT, difficulty TEXT,
            url TEXT, original_status TEXT, revision_flag TEXT, notes TEXT)""")
        db.execute("""CREATE TABLE attempts(
            problem_id INTEGER NOT NULL REFERENCES problems(id),
            number INTEGER NOT NULL CHECK(number>0), logged_at TEXT NOT NULL,
            without_hint INTEGER CHECK(without_hint IN (0,1)),
            hiccups TEXT CHECK(hiccups IN ('no','minor','major')),
            notes TEXT NOT NULL, source TEXT NOT NULL,
            PRIMARY KEY(problem_id,number),
            CHECK(source='sheet' OR (without_hint IS NOT NULL AND hiccups IS NOT NULL)))""")
        for pid, row in enumerate(read_sheet(sheet), 1):
            step, title, level, status, done, cold, flag, revised, rcold, note, url = row
            db.execute('INSERT INTO problems VALUES(?,?,?,?,?,?,?,?)',
                       (pid, step, title, level, url, status, flag, note))
            for num, (date, hint) in enumerate([(done, cold), (revised, rcold)], 1):
                if date:
                    db.execute("INSERT INTO attempts VALUES(?,?,?,?,NULL,'','sheet')",
                               (pid, num, date, {'Y':1,'N':0,'NN':0}.get(hint)))
        db.execute('PRAGMA user_version=1')


def snapshot(db):
    db.row_factory = sqlite3.Row
    data = {row['id']: dict(row, attempts=[]) for row in db.execute('SELECT * FROM problems ORDER BY id')}
    for row in db.execute('SELECT * FROM attempts ORDER BY problem_id,number'):
        item = dict(row)
        if item['without_hint'] is not None:
            item['without_hint'] = bool(item['without_hint'])
        data[item['problem_id']]['attempts'].append(item)
    return list(data.values())


def append(db, data):
    if not isinstance(data, dict):
        raise ValueError
    pid, number, hint, hiccups, notes = (data.get(k) for k in
        ('problem_id','number','without_hint','hiccups','notes'))
    if (type(pid) is not int or type(number) is not int or type(hint) is not bool
            or hiccups not in ('no','minor','major') or not isinstance(notes, str)
            or len(notes)>10000):
        raise ValueError
    with db:
        db.execute('BEGIN IMMEDIATE')
        if not db.execute('SELECT 1 FROM problems WHERE id=?',(pid,)).fetchone():
            raise ValueError
        expected = db.execute('SELECT count(*)+1 FROM attempts WHERE problem_id=?',(pid,)).fetchone()[0]
        if number != expected:
            raise LookupError
        db.execute("INSERT INTO attempts VALUES(?,?,?,?,?,?,'app')",
                   (pid, number, datetime.now(timezone.utc).isoformat(), hint, hiccups, notes.strip()))


class Handler(BaseHTTPRequestHandler):
    def respond(self, code, body, mime='application/json'):
        self.send_response(code)
        self.send_header('Content-Type', mime+'; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; object-src 'none'")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host') != ADDRESS:
            return self.send_error(403)
        files = {'/':('index.html','text/html'), '/app.js':('app.js','text/javascript'),
                 '/style.css':('style.css','text/css')}
        if self.path in files:
            name, mime = files[self.path]
            return self.respond(200,(ROOT/name).read_bytes(),mime)
        if self.path != '/api/problems':
            return self.send_error(404)
        with closing(sqlite3.connect(DB)) as db:
            self.respond(200,json.dumps(snapshot(db)).encode())

    def do_POST(self):
        if self.headers.get('Host') != ADDRESS or self.headers.get('Origin') != 'http://'+ADDRESS:
            return self.send_error(403)
        if self.path != '/api/attempts' or self.headers.get_content_type() != 'application/json':
            return self.send_error(400)
        try:
            length = int(self.headers.get('Content-Length',0))
            if not 0 < length <= 65536:
                raise ValueError
            with closing(sqlite3.connect(DB)) as db:
                initialize(db)
                append(db, json.loads(self.rfile.read(length)))
                result = snapshot(db)
        except ValueError:
            return self.send_error(400)
        except LookupError:
            return self.send_error(409)
        self.respond(201,json.dumps(result).encode())


if __name__ == '__main__':
    with HTTPServer(('127.0.0.1',8765), Handler) as server:
        with closing(sqlite3.connect(DB)) as db:
            initialize(db)
        print('Snowball is running at http://'+ADDRESS+' — Ctrl+C to stop')
        webbrowser.open('http://'+ADDRESS)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
