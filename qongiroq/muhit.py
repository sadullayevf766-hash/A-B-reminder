"""Umumiy: .env o'qish/yozish (sirlar faqat .env da, ekranga chiqarilmaydi)."""
from pathlib import Path

ILDIZ = Path(__file__).resolve().parent.parent
ENV = ILDIZ / '.env'


def env_oqi() -> dict:
    natija = {}
    if not ENV.exists():
        return natija
    for qator in ENV.read_text(encoding='utf-8').splitlines():
        if '=' in qator and not qator.lstrip().startswith('#'):
            k, v = qator.split('=', 1)
            natija[k.strip()] = v.strip().strip('"').strip("'")
    return natija


def env_yoz(kalit: str, qiymat: str) -> None:
    """Kalitni .env da almashtiradi yoki oxiriga qo'shadi; boshqa qatorlarga tegmaydi."""
    qatorlar = ENV.read_text(encoding='utf-8').splitlines() if ENV.exists() else []
    topildi = False
    for i, q in enumerate(qatorlar):
        if q.split('=', 1)[0].strip() == kalit:
            qatorlar[i] = f'{kalit}={qiymat}'
            topildi = True
    if not topildi:
        qatorlar.append(f'{kalit}={qiymat}')
    ENV.write_text('\n'.join(qatorlar) + '\n', encoding='utf-8')


def api_kalitlari() -> tuple[int, str]:
    e = env_oqi()
    if not e.get('TG_API_ID') or not e.get('TG_API_HASH'):
        raise SystemExit(".env da TG_API_ID yoki TG_API_HASH yo'q")
    return int(e['TG_API_ID']), e['TG_API_HASH']
