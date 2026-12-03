// Catches render errors anywhere in the app and shows a plain screen with a message and a
// Back to Home button instead of a white screen. React only supports error boundaries as class
// components, so this is the one class component in the project.
import { Component } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Button from './Button';
import { useGameStore } from '../store/gameStore';
import { colors, fontSizes, spacing } from '../theme/theme';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
    this.goHome = this.goHome.bind(this);
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.warn('Screen crashed:', error?.message ?? error);
  }

  /** Ends the game in the store (its save is kept), shows the app again and goes to Home. */
  goHome() {
    try {
      useGameStore.getState().quit();
    } catch {
      // the store itself failed; showing Home is still worth trying
    }
    this.setState({ failed: false }, () => {
      try {
        if (router.canDismiss()) router.dismissAll();
        else router.replace('/');
      } catch (error) {
        console.warn('Could not navigate Home:', error?.message ?? error);
      }
    });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.message}>The screen could not be shown. Your game is saved after every move.</Text>
        <Button label="Back to Home" onPress={this.goHome} />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: fontSizes.large,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  message: {
    fontSize: fontSizes.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
});
