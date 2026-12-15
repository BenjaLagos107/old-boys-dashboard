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

function stripNonLettersAndSpaces(str: string): string {
  return normalizeText(str)
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseWhatsappRoster(text: string, catalogs: AdminCatalogs): WhatsappParseResult {
  const result: WhatsappParseResult = {
    matchedPlayerIds: [],
    notFoundPlayers: [],
  };

  const normalizedNewlines = text.replace(/\r\n/g, '\n');

  // 1. Fecha (soporta "12-09-26", "12/09/2026", "12/09", "sábado 12 de septiembre", etc.)
  const dateMatch = normalizedNewlines.match(
    /(?:\uD83D\uDDD3\uFE0F?|lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo)\s*([^\n]+)/i
  );
  if (dateMatch) {
    const dateStr = normalizeText(dateMatch[1]);
    const meses = [
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
      'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
    ];
    let yearStr = String(new Date().getFullYear());
    let monthStr: string | null = null;
    let dayStr: string | null = null;

    const fullNumeric = dateStr.match(/(\d{1,2})\s*[\/\-]\s*(\d{1,2})(?:\s*[\/\-]\s*(\d{2,4}))?/);
    if (fullNumeric) {
      dayStr = fullNumeric[1].padStart(2, '0');
      monthStr = fullNumeric[2].padStart(2, '0');
      if (fullNumeric[3]) {
        yearStr = fullNumeric[3].length === 2 ? `20${fullNumeric[3]}` : fullNumeric[3];
      }
    } else {
      const diaMatch = dateStr.match(/\b(\d{1,2})\b/);
      const mesMatch = meses.findIndex((m) => dateStr.includes(m));
      const anioMatch = dateStr.match(/\b(20\d{2})\b/);
      if (diaMatch && mesMatch !== -1) {
        dayStr = diaMatch[1].padStart(2, '0');
        monthStr = String(mesMatch + 1).padStart(2, '0');
        if (anioMatch) yearStr = anioMatch[1];
      }
    }

    if (dayStr && monthStr) {
      result.date = `${yearStr}-${monthStr}-${dayStr}`;
    }
  }

  // 2. Rival (soporta "🆚ZARA FC", "🆚 Zara FC", "VS Zara FC", etc.)
  const rivalMatch = normalizedNewlines.match(/(?:\uD83C\uDD9A|\bVS\b|\bvs\b|\bVs\b)\s*([^\n]+)/);
  if (rivalMatch) {
    const rivalClean = stripNonLettersAndSpaces(rivalMatch[1]);
    if (rivalClean) {
      const sortedRivales = [...catalogs.rivales].sort(
        (a, b) => b.nombre.length - a.nombre.length
      );
      const exactRival = sortedRivales.find(
        (r) => stripNonLettersAndSpaces(r.nombre) === rivalClean
      );
      const partialRival =
        exactRival ||
        sortedRivales.find((r) => {
          const rn = stripNonLettersAndSpaces(r.nombre);
          return rn.length > 0 && (rn.includes(rivalClean) || rivalClean.includes(rn));
        });
      if (partialRival) result.rivalName = partialRival.nombre;
    }
  }

  // 3. Competencia / Cancha (prioriza nombres de competencia más específicos primero)
  const venueMatches = [
    ...normalizedNewlines.matchAll(/(?:\uD83C\uDFDF\uFE0F?|\bCANCHA\b)\s*([^\n]+)/gi),
  ];
  const sortedComps = [...catalogs.competencias].sort(
    (a, b) => b.nombre.length - a.nombre.length
  );
  for (const vm of venueMatches) {
    const vText = stripNonLettersAndSpaces(vm[1]);
    if (!vText) continue;
    const matchedComp = sortedComps.find((c) => {
      const cn = stripNonLettersAndSpaces(c.nombre);
      return cn.length > 0 && (vText.includes(cn) || cn.includes(vText));
    });
    if (matchedComp) {
      result.competitionName = matchedComp.nombre;
      break;
    }
  }

  // 4. Citados (soporta "1.- M.Llusa", "16.-P.Román", "1. Juan Perez", "1) J. Perez", "1- J. Perez")
  const citadosMatch = normalizedNewlines.match(/(?:CITADOS|CONVOCADOS|N[OÓ]MINA)/i);
  if (citadosMatch && citadosMatch.index !== undefined) {
    const citadosBlock = normalizedNewlines.slice(citadosMatch.index);
    const blockLines = citadosBlock.split('\n');

    for (const line of blockLines) {
      const upperLine = line.toUpperCase();
      if (upperLine.includes('VAMOS CON TODO') || upperLine.includes('DEBEN LLEVAR')) {
        break;
      }

      const pMatch = line.match(/^\s*\d+\s*[\.\-\)\:]+\s*(.*)$/);
      if (!pMatch) continue;

      const rawName = pMatch[1]
        .replace(/^[\.\-\)\:\s]+/, '')
        .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]+/gu, '')
        .trim();
      if (!rawName) continue;

      const normRaw = normalizeText(rawName);
      let matchedId: string | null = null;

      // Caso A: Inicial + Apellido (ej. "M.Llusa", "B. Chahud", "P.Román", "C.Peñafiel")
      const initialMatch = rawName.match(/^([A-Za-zÁÉÍÓÚÜÑáéíóúüñ])\s*\.\s*(.+)$/);
      if (initialMatch) {
        const inicial = normalizeText(initialMatch[1]).charAt(0);
        const apellido = normalizeText(initialMatch[2]).replace(/\s+/g, '');

        // 1) Coincidencia exacta de inicial + apellido completo (o primer apellido)
        const exactMatch = catalogs.jugadores.find((j) => {
          const jNom = normalizeText(j.nombre || '');
          const jApeFull = normalizeText(j.apellido || '').replace(/\s+/g, '');
          const jApeFirst = normalizeText((j.apellido || '').split(/\s+/)[0] || '');
          return jNom.charAt(0) === inicial && (jApeFull === apellido || jApeFirst === apellido);
        });

        // 2) Fallback: inicial + startsWith o includes en apellido
        const partialMatch =
          exactMatch ||
          catalogs.jugadores.find((j) => {
            const jNom = normalizeText(j.nombre || '');
            const jApe = normalizeText(j.apellido || '').replace(/\s+/g, '');
            return jNom.charAt(0) === inicial && (jApe.startsWith(apellido) || jApe.includes(apellido));
          });

        if (partialMatch) matchedId = partialMatch.id_jugador;
      } else {
        // Caso B: Nombre completo / parcial / apodo
        const exactFull = catalogs.jugadores.find((j) => {
          const fullJ = normalizeText(`${j.nombre} ${j.apellido || ''}`);
          return fullJ === normRaw;
        });

        const includesFull =
          exactFull ||
          catalogs.jugadores.find((j) => {
            const fullJ = normalizeText(`${j.nombre} ${j.apellido || ''}`);
            return fullJ.includes(normRaw) || normRaw.includes(fullJ);
          });

        if (includesFull) {
          matchedId = includesFull.id_jugador;
        } else {
          const rawParts = normRaw.split(/\s+/).filter(Boolean);
          if (rawParts.length >= 2) {
            const fName = rawParts[0];
            const lName = rawParts[rawParts.length - 1];
            const matchFuzzy = catalogs.jugadores.find((j) => {
              const jNom = normalizeText(j.nombre || '');
              const jApe = normalizeText(j.apellido || '');
              return jNom.includes(fName) && jApe.includes(lName);
            });
            if (matchFuzzy) matchedId = matchFuzzy.id_jugador;
          } else if (rawParts.length === 1) {
            const byNicknameOrSurname = catalogs.jugadores.find((j) => {
              const apodo = normalizeText(j.apodo || '');
              const ape = normalizeText(j.apellido || '');
              return (apodo && apodo === normRaw) || ape === normRaw;
            });
            if (byNicknameOrSurname) matchedId = byNicknameOrSurname.id_jugador;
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
