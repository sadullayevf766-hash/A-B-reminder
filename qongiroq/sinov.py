"""Sinov qo'ng'irog'i: qo'ng'iroqchi hisobdan bitta odamga qo'ng'iroq qilib, ovozni eshittiradi.

Ishlatish:  .venv\\Scripts\\python qongiroq\\sinov.py Fayzulla_Sadullayev
Ovoz: qongiroq/ovoz.ogg bo'lsa — u; bo'lmasa sinov signali yaratiladi (qongiroq/signal.ogg).
"""
import asyncio
import subprocess
import sys
from pathlib import Path

from telethon import TelegramClient
from telethon.sessions import StringSession
from pytgcalls import PyTgCalls, filters
from pytgcalls.types import CallConfig, StreamEnded

from muhit import api_kalitlari, env_oqi

PAPKA = Path(__file__).resolve().parent
JAVOB_KUTISH = 45  # soniya: telefonni ko'tarishini kutish


def ovoz_fayli() -> Path:
    ovoz = PAPKA / 'ovoz.ogg'
    if ovoz.exists():
        return ovoz
    signal = PAPKA / 'signal.ogg'
    if not signal.exists():
        # 3 ta qisqa signal, oralarda jimlik — jami ~6 s
        subprocess.run([
            'ffmpeg', '-y', '-loglevel', 'error',
            '-f', 'lavfi', '-i', 'sine=frequency=880:duration=0.6',
            '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=mono:d=0.6',
            '-filter_complex', '[0][1][0][1][0][1]concat=n=6:v=0:a=1',
            '-ar', '48000', '-ac', '1', str(signal),
        ], check=True)
    return signal


async def main():
    if len(sys.argv) < 2:
        raise SystemExit('Kimga? Masalan: sinov.py Fayzulla_Sadullayev')
    kimga = sys.argv[1].lstrip('@')
    api_id, api_hash = api_kalitlari()
    sessiya = env_oqi().get('TG_SESSION')
    if not sessiya:
        raise SystemExit("Avval kirish.py ni ishga tushiring (.env da TG_SESSION yo'q)")

    client = TelegramClient(StringSession(sessiya), api_id, api_hash)
    await client.start()
    men = await client.get_me()
    odam = await client.get_entity(kimga)
    print(f'[1] Qo\'ng\'iroqchi: @{men.username or men.id} → {kimga} (id {odam.id})')

    calls = PyTgCalls(client)
    tugadi = asyncio.Event()

    @calls.on_update(filters.stream_end())
    async def _tugadi(_, update: StreamEnded):
        tugadi.set()

    await calls.start()
    fayl = ovoz_fayli()
    print(f'[2] Qo\'ng\'iroq qilinmoqda ({JAVOB_KUTISH} s kutiladi), ovoz: {fayl.name}')
    try:
        await calls.play(odam.id, str(fayl), config=CallConfig(timeout=JAVOB_KUTISH))
        print('[3] Javob berildi — ovoz eshittirilmoqda')
        try:
            await asyncio.wait_for(tugadi.wait(), timeout=30)
            print('[4] Ovoz tugadi')
        except asyncio.TimeoutError:
            print('[4] 30 s ichida ovoz tugagani haqida xabar kelmadi')
        await asyncio.sleep(1)
    except Exception as e:  # natija qanday bo'lsa — ochiq aytiladi
        print(f'[X] Qo\'ng\'iroq bo\'lmadi: {type(e).__name__}: {e}')
    finally:
        try:
            await calls.leave_call(odam.id)
            print('[5] Qo\'ng\'iroq yakunlandi')
        except Exception as e:
            print(f'[5] yakunlash: {type(e).__name__}: {e}')
        await client.disconnect()


if __name__ == '__main__':
    asyncio.run(main())
