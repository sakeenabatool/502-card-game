// Data shapes used by the engine, documented as JSDoc typedefs. This file has no runtime code.

/** @typedef {import('./cards').Card} Card */
/** @typedef {import('./cards').Suit} Suit */

/** @typedef {'human'|'bot'} PlayerId */

/**
 * Effect waiting for the current player to answer or accept.
 * draw2: total grows by 2 per 2 played (2, 4, 6, 8). aceSpades: always 5. skip: lose the turn, no draw.
 * @typedef {{type:'none'} | {type:'draw2', total:number} | {type:'aceSpades', total:5} | {type:'skip'}} Pending
 */

/**
 * Result of a finished round.
 * @typedef {Object} RoundResult
 * @property {PlayerId} winner
 * @property {'emptyHand'|'sevenOfHearts'|'stalemate'} reason
 * @property {Object<PlayerId, number>} points      Points each player scored this round.
 * @property {PlayerId[]} eliminated                Players eliminated by this round.
 */

/**
 * Full game state. Plain object, never mutated by the engine (every action returns a new state).
 * @typedef {Object} GameState
 * @property {number} seed                     Game seed; every shuffle is derived from it.
 * @property {Card[]} drawPile                 Index 0 is the top card.
 * @property {Card[]} discardPile              Last element is the top card.
 * @property {Object<PlayerId, Card[]>} hands
 * @property {Object<PlayerId, number>} totals Running scores across rounds.
 * @property {Object<PlayerId, boolean>} eliminated
 * @property {PlayerId} currentPlayer
 * @property {Suit|null} activeSuit            Suit named by a Jack; cleared when another card is played.
 * @property {Pending} pending
 * @property {PlayerId} roundStarter
 * @property {number} roundNumber              Starts at 1.
 * @property {'playing'|'roundEnd'|'gameEnd'} phase
 * @property {RoundResult|null} roundResult
 * @property {PlayerId|null} gameWinner        Set when phase is 'gameEnd'.
 * @property {number} reshuffleCount           Reshuffles this round, used to derive reshuffle seeds.
 * @property {number} stalemateCount           Consecutive turns where nothing could be drawn or played.
 */

/**
 * Something a player does. `player` is optional; when given it must be the current player.
 * DRAW is a voluntary or forced draw on a normal turn, or accepting a pending effect.
 * @typedef {{type:'PLAY', cardId:string, chosenSuit?:Suit, player?:PlayerId}
 *   | {type:'DRAW', player?:PlayerId}
 *   | {type:'NEXT_ROUND'}} Action
 */

/**
 * Things that happened while applying an action, in order, so the UI can animate them.
 * @typedef {{type:'cardPlayed', player:PlayerId, card:Card}
 *   | {type:'jackSuitChosen', player:PlayerId, suit:Suit}
 *   | {type:'cardDrawn', player:PlayerId, card:Card, reason:'voluntary'|'forced'|'penalty'}
 *   | {type:'penaltyApplied', player:PlayerId, kind:'draw2'|'aceSpades', total:number, automatic:boolean}
 *   | {type:'skipApplied', player:PlayerId, automatic:boolean}
 *   | {type:'reshuffled', count:number}
 *   | {type:'roundEnded', winner:PlayerId, reason:RoundResult['reason'], points:Object<PlayerId, number>}
 *   | {type:'playerEliminated', player:PlayerId}
 *   | {type:'gameEnded', winner:PlayerId}
 *   | {type:'roundStarted', roundNumber:number, starter:PlayerId}} GameEvent
 */

export {};
