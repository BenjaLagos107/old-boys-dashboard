import type { AdminCatalogs } from './types';

export interface WhatsappParseResult {
  date?: string;
  rivalName?: string;
  competitionName?: string;
  matchedPlayerIds: string[];
  notFoundPlayers: string[];
}

function normalizeText(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function parseWhatsappRoster(text: string, catalogs: AdminCatalogs): WhatsappParseResult {
  const result: WhatsappParseResult = {
    matchedPlayerIds: [],
    notFoundPlayers: [],
  };

  // 1. Fecha
  const dateMatch = text.match(
    /(?:\uD83D\uDDD3\uFE0F|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)\s*(.*?)\n/i
  );
  if (dateMatch) {
    const dateStr = dateMatch[1].toLowerCase().trim();
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    let monthStr: string | null = null;
    let dayStr: string | null = null;

    const slashMatch = dateStr.match(/(\d{1,2})\/(\d{1,2})/);
    if (slashMatch) {
      dayStr = slashMatch[1].padStart(2, '0');
      monthStr = slashMatch[2].padStart(2, '0');
    } else {
      const diaMatch = dateStr.match(/\d+/);
      const mesMatch = meses.findIndex((m) => dateStr.includes(m));
      if (diaMatch && mesMatch !== -1) {
        dayStr = String(diaMatch[0]).padStart(2, '0');
        monthStr = String(mesMatch + 1).padStart(2, '0');
      }
    }

    if (dayStr && monthStr) {
      const year = new Date().getFullYear();
      result.date = `${year}-${monthStr}-${dayStr}`;
    }
  }

  // 2. Rival
  const rivalMatch = text.match(/(?:\uD83C\uDD9A|VS|vs|Vs)\s*(.*?)\n/);
  if (rivalMatch) {
    const rivalName = normalizeText(rivalMatch[1]);
    const matchedRival = catalogs.rivales.find(
      (r) =>
        normalizeText(r.nombre).includes(rivalName) ||
        rivalName.includes(normalizeText(r.nombre))
    );
    if (matchedRival) result.rivalName = matchedRival.nombre;
  }

  // 3. Competencia / Cancha
  const venueMatches = [...text.matchAll(/(?:\uD83C\uDFDF\uFE0F|CANCHA|cancha|Cancha)\s*(.*?)\n/gi)];
  for (const vm of venueMatches) {
    const vText = normalizeText(vm[1]);
    const matchedComp = catalogs.competencias.find(
      (c) =>
        vText.includes(normalizeText(c.nombre)) || normalizeText(c.nombre).includes(vText)
    );
    if (matchedComp) {
      result.competitionName = matchedComp.nombre;
      break;
    }
  }

  // 4. Citados
  const citadosMatch = text.toUpperCase().match(/CITADOS/);
  if (citadosMatch && citadosMatch.index !== undefined) {
    const citadosBlock = text.slice(citadosMatch.index);
    const blockLines = citadosBlock.split('\n');

    for (const line of blockLines) {
      if (
        line.toUpperCase().includes('VAMOS CON TODO') ||
        line.toUpperCase().includes('DEBEN LLEVAR')
      ) {
        break;
      }

      const pMatch = line.match(/^\s*\d+[\-\.\)]\s*(.*)$/);
      if (!pMatch) continue;

      const rawName = pMatch[1].trim();
      const normRaw = normalizeText(rawName);
      let matchedId: string | null = null;

      if (rawName.includes('.')) {
        const parts = rawName.split('.');
        const inicial = normalizeText(parts[0]).charAt(0);
        const apellido = normalizeText(parts[1] || '').replace(/\s+/g, '');

        const match = catalogs.jugadores.find((j) => {
          const jApe = normalizeText(j.apellido || '').replace(/\s+/g, '');
          const jNom = normalizeText(j.nombre || '');
          return jApe.includes(apellido) && jNom.charAt(0) === inicial;
        });
        if (match) matchedId = match.id_jugador;
      } else {
        const match = catalogs.jugadores.find((j) => {
          const fullJ = normalizeText(`${j.nombre} ${j.apellido || ''}`);
          return fullJ === normRaw || fullJ.includes(normRaw) || normRaw.includes(fullJ);
        });
        if (match) {
          matchedId = match.id_jugador;
        } else {
          const rawParts = normRaw.split(' ').filter(Boolean);
          if (rawParts.length >= 2) {
            const fName = rawParts[0];
            const lName = rawParts[rawParts.length - 1];
            const matchFuzzy = catalogs.jugadores.find((j) => {
              const jNom = normalizeText(j.nombre || '');
              const jApe = normalizeText(j.apellido || '');
              return jNom.includes(fName) && jApe.includes(lName);
            });
            if (matchFuzzy) matchedId = matchFuzzy.id_jugador;
          }
        }
      }

      if (matchedId) {
        if (!result.matchedPlayerIds.includes(matchedId)) {
          result.matchedPlayerIds.push(matchedId);
        }
      } else {
        result.notFoundPlayers.push(rawName);
      }
    }
  }

  return result;
}
