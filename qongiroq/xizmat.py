"""Qo'ng'iroqchi xizmat: bot (node) shu yerga so'rov yuboradi, xizmat Telegram hisobidan qo'ng'iroq qiladi.

  POST http://127.0.0.1:<QONGIROQ_PORT>/qongiroq   {"username": "Aslanova_Gavhar"}
       → {"natija": "javob_berdi" | "javob_bermadi" | "rad_etdi" | "band" | "uzildi" | "cheklangan" | "xato", "izoh": "..."}
  GET  /health → {"ok": true}

Faqat 127.0.0.1 da tinglaydi (tashqaridan kirib bo'lmaydi). Bir vaqtda bitta qo'ng'iroq — qolganlari navbatda.
Sirlar: TG_API_ID, TG_API_HASH, TG_SESSION — muhit o'zgaruvchilaridan (serverda) yoki .env dan (noutbukda).
Ovoz: QONGIROQ_OVOZ (sukut: qongiroq/ovoz.pcm) — xom PCM s16le, 48000 Hz, mono (ffmpeg serverda kerak emas).
"""
import asyncio
import logging
import os
from pathlib import Path

from aiohttp import web
from ntgcalls import MediaSource
from telethon import TelegramClient
from telethon.errors import FloodError, PeerFloodError
from telethon.sessions import StringSession
from pytgcalls import PyTgCalls, filters
from pytgcalls.exceptions import CallBusy, CallDeclined, CallDiscarded, TimedOutAnswer
from pytgcalls.types import CallConfig, StreamEnded
from pytgcalls.types.raw import AudioParameters, AudioStream, Stream

from muhit import env_oqi

PAPKA = Path(__file__).resolve().parent
JAVOB_KUTISH = 45  # soniya — telefonni ko'tarishni kutish
OVOZ_KUTISH = 60   # soniya — ovoz tugashini kutish (undan uzun ovoz kesiladi)

log = logging.getLogger('qongiroq')


def natija_turi(xato: BaseException | None) -> str:
    """Qo'ng'iroq natijasini qisqa kodga aylantiradi (bot shu kod bo'yicha matn yozadi)."""
    if xato is None:
        return 'javob_berdi'
    if isinstance(xato, TimedOutAnswer):
        return 'javob_bermadi'
    if isinstance(xato, CallDeclined):
        return 'rad_etdi'
    if isinstance(xato, CallBusy):
        return 'band'
    if isinstance(xato, CallDiscarded):
        return 'uzildi'
    if isinstance(xato, (PeerFloodError, FloodError)):
        return 'cheklangan'
    return 'xato'


def sozlama(nom: str) -> str | None:
    return os.environ.get(nom) or env_oqi().get(nom)


class Qongiroqchi:
    def __init__(self, client: TelegramClient, ovoz: Path):
        self.client = client
        self.ovoz = ovoz
        self.calls = PyTgCalls(client)
        self.navbat = asyncio.Lock()
        self._tugash: dict[int, asyncio.Event] = {}

        @self.calls.on_update(filters.stream_end())
        async def _tugadi(_, update: StreamEnded):
            hodisa = self._tugash.get(update.chat_id)
            if hodisa:
                hodisa.set()

    async def boshlash(self):
        await self.client.start()
        await self.calls.start()

    async def qongiroq(self, username: str) -> dict:
        async with self.navbat:
            try:
                odam = await self.client.get_entity(username.lstrip('@'))
            except Exception as e:
                return {'natija': 'xato', 'izoh': f'topilmadi: {type(e).__name__}'}
            hodisa = asyncio.Event()
            self._tugash[odam.id] = hodisa
            oqim = Stream(microphone=AudioStream(MediaSource.FILE, str(self.ovoz), AudioParameters(48000, 1)))
            xato = None
            try:
                await self.calls.play(odam.id, oqim, config=CallConfig(timeout=JAVOB_KUTISH))
                try:
                    await asyncio.wait_for(hodisa.wait(), timeout=OVOZ_KUTISH)
                except asyncio.TimeoutError:
                    log.warning('ovoz tugashi haqida xabar kelmadi: %s', username)
                await asyncio.sleep(1)
            except Exception as e:
                xato = e
            finally:
                self._tugash.pop(odam.id, None)
                try:
                    await self.calls.leave_call(odam.id)
                except Exception:
                    pass  # qo'ng'iroq allaqachon tugagan bo'lishi mumkin — bu xato emas
            natija = natija_turi(xato)
            izoh = '' if xato is None else f'{type(xato).__name__}: {xato}'[:200]
            log.info('[qongiroq] %s → %s %s', username, natija, izoh)
            return {'natija': natija, 'izoh': izoh}


def ilova(q: Qongiroqchi) -> web.Application:
    async def qongiroq(req: web.Request):
        try:
            data = await req.json()
        except Exception:
            return web.json_response({'natija': 'xato', 'izoh': "JSON noto'g'ri"}, status=400)
        username = str(data.get('username') or '').strip()
        if not username:
            return web.json_response({'natija': 'xato', 'izoh': "username yo'q"}, status=400)
        return web.json_response(await q.qongiroq(username))

    async def health(_):
        return web.json_response({'ok': True})

    app = web.Application()
    app.router.add_post('/qongiroq', qongiroq)
    app.router.add_get('/health', health)
    return app


async def main():
    logging.basicConfig(level=logging.INFO, format='%(message)s')
    api_id, api_hash, sessiya = sozlama('TG_API_ID'), sozlama('TG_API_HASH'), sozlama('TG_SESSION')
    if not (api_id and api_hash and sessiya):
        raise SystemExit("[qongiroq] TG_API_ID, TG_API_HASH yoki TG_SESSION yo'q — xizmat ishga tushmadi")
    ovoz = Path(sozlama('QONGIROQ_OVOZ') or PAPKA / 'ovoz.pcm')
    if not ovoz.exists():
        raise SystemExit(f'[qongiroq] ovoz fayli topilmadi: {ovoz}')
    q = Qongiroqchi(TelegramClient(StringSession(sessiya), int(api_id), api_hash), ovoz)
    await q.boshlash()
    men = await q.client.get_me()
    port = int(sozlama('QONGIROQ_PORT') or 8081)
    runner = web.AppRunner(ilova(q))
    await runner.setup()
    await web.TCPSite(runner, '127.0.0.1', port).start()
    log.info('[qongiroq] tayyor: id %s, 127.0.0.1:%s, ovoz %s', men.id, port, ovoz.name)
    await asyncio.Event().wait()


if __name__ == '__main__':
    asyncio.run(main())
