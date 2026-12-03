// Plain-text wording shown by the game screen: auto-applied penalty banners, the coin toss,
// pending-effect hints, round end reasons and suit names.

export const SUIT_NAMES = { H: 'Hearts', D: 'Diamonds', C: 'Clubs', S: 'Spades' };

const who = (player) => (player === 'human' ? 'You' : 'Bot');

/**
 * Text for penalties and skips the engine applied automatically, or null if there were none.
 * The number of cards is counted from the cardDrawn events (it can be lower than the penalty
 * when the draw pile runs out).
 * @param {import('../engine/types').GameEvent[]} events
 * @returns {string|null}
 */
export function describeAutoEvents(events) {
  const parts = [];
  events.forEach((event, index) => {
    if (!event.automatic) return;
    if (event.type === 'skipApplied') {
      parts.push(event.player === 'human' ? 'You are skipped.' : 'Bot is skipped.');
    }
    if (event.type === 'penaltyApplied') {
      let drawn = 0;
      for (let i = index + 1; i < events.length; i += 1) {
        const next = events[i];
        if (next.type === 'reshuffled') continue;
        if (next.type !== 'cardDrawn' || next.reason !== 'penalty') break;
        drawn += 1;
      }
      parts.push(`${who(event.player)} drew ${drawn} penalty card${drawn === 1 ? '' : 's'}.`);
    }
  });
  return parts.length ? parts.join(' ') : null;
}

/** Coin toss result shown at the start of round 1 (CLAUDE.md decision 4). */
export function coinTossText(starter) {
  return starter === 'human' ? 'Coin toss: You start' : 'Coin toss: Bot starts';
}

/** Hint for the pending effect from the point of view of the player who must answer it. */
export function pendingText(pending, currentPlayer) {
  const you = currentPlayer === 'human';
  if (pending.type === 'draw2') {
    return you ? `Play a 2 or take ${pending.total} cards` : `Bot must play a 2 or take ${pending.total} cards`;
  }
  if (pending.type === 'aceSpades') {
    return you ? 'Play an Ace or take 5 cards' : 'Bot must play an Ace or take 5 cards';
  }
  if (pending.type === 'skip') return you ? 'Play an 8 or pass your turn' : 'Bot must play an 8 or be skipped';
  return null;
}

/** One line saying who won the round and how. */
export function roundWinnerText(winner, reason) {
  const name = winner === 'human' ? 'You' : 'Bot';
  if (reason === 'sevenOfHearts') return `${name} won the round with the 7 of Hearts.`;
  if (reason === 'stalemate') return `${name} won the round with the lower hand.`;
  return `${name} won the round by playing ${winner === 'human' ? 'your' : 'its'} last card.`;
}

/** Extra explanation for how the round ended, or null. */
export function roundEndNote(reason) {
  if (reason === 'stalemate') return 'Round ended: no cards left to draw';
  if (reason === 'sevenOfHearts') return 'The 7 of Hearts ends the round at once. Cards left in hand still count.';
  return null;
}

/** Note when the round winner is at 502 or more but survives because winners are exempt that round. */
export function survivalNote(winner, totals) {
  if (totals[winner] < 502) return null;
  return winner === 'human'
    ? 'You are on 502 or more but survive this round as its winner. You are checked again after the next round.'
    : 'The bot is on 502 or more but survives this round as its winner. It is checked again after the next round.';
}
