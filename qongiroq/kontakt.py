"""Faqat o'qish: qo'ng'iroqchi hisob uchun odam kontaktmi, o'zaro kontaktmi."""
import asyncio
import sys

from telethon import TelegramClient
from telethon.sessions import StringSession

from muhit import api_kalitlari, env_oqi


async def main():
    api_id, api_hash = api_kalitlari()
    client = TelegramClient(StringSession(env_oqi()['TG_SESSION']), api_id, api_hash)
    await client.start()
    for kimga in sys.argv[1:]:
        u = await client.get_entity(kimga.lstrip('@'))
        print(f'{kimga}: kontakt={u.contact} ozaro_kontakt={u.mutual_contact}')
    await client.disconnect()


if __name__ == '__main__':
    asyncio.run(main())
