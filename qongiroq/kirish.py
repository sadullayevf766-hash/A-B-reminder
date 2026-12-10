"""Qo'ng'iroqchi Telegram hisobiga BIR MARTA kirish.

Telefon raqam, Telegram yuborgan kod va (bo'lsa) ikki bosqichli parolni EGASI o'zi kiritadi.
Natija — sessiya qatori .env ga TG_SESSION bo'lib yoziladi (ekranga chiqarilmaydi).
"""
import asyncio

from telethon import TelegramClient
from telethon.sessions import StringSession

from muhit import api_kalitlari, env_oqi, env_yoz


async def main():
    api_id, api_hash = api_kalitlari()
    if env_oqi().get('TG_SESSION'):
        print("TG_SESSION allaqachon bor. Qayta kirish uchun .env dan TG_SESSION qatorini o'chiring.")
        return
    client = TelegramClient(StringSession(), api_id, api_hash)
    await client.start(
        phone=lambda: input('Yangi hisob telefon raqami (+998...): '),
        code_callback=lambda: input("Telegram yuborgan kod: "),
        password=lambda: input("Ikki bosqichli parol (bo'lmasa Enter): "),
    )
    men = await client.get_me()
    env_yoz('TG_SESSION', client.session.save())
    print(f"✅ Kirildi: {men.first_name} (@{men.username or '-'}), id {men.id}. Sessiya .env ga yozildi.")
    await client.disconnect()


if __name__ == '__main__':
    asyncio.run(main())
