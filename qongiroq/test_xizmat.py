"""Qo'ng'iroqchi xizmat testlari (Telegram'siz): natija kodlari va HTTP qismi."""
import asyncio
import unittest

from aiohttp.test_utils import TestClient, TestServer
from telethon.errors import PeerFloodError
from pytgcalls.exceptions import CallBusy, CallDeclined, CallDiscarded, TimedOutAnswer

from xizmat import ilova, natija_turi


class NatijaTuri(unittest.TestCase):
    def test_kodlar(self):
        self.assertEqual(natija_turi(None), 'javob_berdi')
        self.assertEqual(natija_turi(TimedOutAnswer()), 'javob_bermadi')
        self.assertEqual(natija_turi(CallDeclined(5)), 'rad_etdi')
        self.assertEqual(natija_turi(CallBusy(5)), 'band')
        self.assertEqual(natija_turi(CallDiscarded(5)), 'uzildi')
        self.assertEqual(natija_turi(PeerFloodError(request=None)), 'cheklangan')
        self.assertEqual(natija_turi(RuntimeError('boshqa')), 'xato')


class SoxtaQongiroqchi:
    def __init__(self):
        self.chaqiruvlar = []

    async def qongiroq(self, username):
        self.chaqiruvlar.append(username)
        return {'natija': 'javob_berdi', 'izoh': ''}


class Http(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.q = SoxtaQongiroqchi()
        self.client = TestClient(TestServer(ilova(self.q)))
        await self.client.start_server()

    async def asyncTearDown(self):
        await self.client.close()

    async def test_health(self):
        r = await self.client.get('/health')
        self.assertEqual(r.status, 200)
        self.assertEqual(await r.json(), {'ok': True})

    async def test_qongiroq(self):
        r = await self.client.post('/qongiroq', json={'username': '@Aslanova_Gavhar'})
        self.assertEqual(r.status, 200)
        self.assertEqual((await r.json())['natija'], 'javob_berdi')
        self.assertEqual(self.q.chaqiruvlar, ['@Aslanova_Gavhar'])

    async def test_notogri_sorov(self):
        r = await self.client.post('/qongiroq', json={})
        self.assertEqual(r.status, 400)
        r = await self.client.post('/qongiroq', data='json emas')
        self.assertEqual(r.status, 400)
        self.assertEqual(self.q.chaqiruvlar, [])


if __name__ == '__main__':
    unittest.main()
