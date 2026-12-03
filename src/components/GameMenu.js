// Menu button for the game screen. Opens a small menu with Restart round, Restart game and Quit to
// Home, each confirmed with a dialog before it runs.
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Dialog from './Dialog';
import Button from './Button';
import ConfirmDialog from './ConfirmDialog';
import { colors, fontSizes } from '../theme/theme';

const CONFIRMS = {
  restartRound: {
    title: 'Restart round?',
    message: 'The round is dealt again with a new shuffle. Scores stay the same.',
    confirmLabel: 'Restart round',
  },
  restartGame: {
    title: 'Restart game?',
    message: 'The current game is abandoned and a new game starts from 0 points.',
    confirmLabel: 'Restart game',
  },
  quit: {
    title: 'Quit to Home?',
    message: 'You can resume this game from Home.',
    confirmLabel: 'Quit',
  },
};

export default function GameMenu({ canRestartRound, onRestartRound, onRestartGame, onQuit }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(null); // a key of CONFIRMS, or null

  const choose = (kind) => {
    setOpen(false);
    setConfirm(kind);
  };
  const run = () => {
    const kind = confirm;
    setConfirm(null);
    if (kind === 'restartRound') onRestartRound();
    if (kind === 'restartGame') onRestartGame();
    if (kind === 'quit') onQuit();
  };

  return (
    <>
      <Button label="Menu" variant="secondary" onPress={() => setOpen(true)} />
      <Dialog visible={open} title="Menu" onRequestClose={() => setOpen(false)}>
        <Button label="Restart round" onPress={() => choose('restartRound')} disabled={!canRestartRound} />
        {!canRestartRound ? <Text style={styles.note}>Available only before the first move of a round.</Text> : null}
        <Button label="Restart game" onPress={() => choose('restartGame')} />
        <Button label="Quit to Home" onPress={() => choose('quit')} />
        <Button label="Close" variant="secondary" onPress={() => setOpen(false)} />
      </Dialog>
      <ConfirmDialog
        visible={confirm !== null}
        {...(CONFIRMS[confirm] ?? CONFIRMS.quit)}
        onConfirm={run}
        onCancel={() => setConfirm(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  note: {
    fontSize: fontSizes.small,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: -8,
  },
});
