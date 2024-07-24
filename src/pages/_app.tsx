import '../app/globals.css';
import type { AppProps } from 'next/app'
import Head from 'next/head';
import React, { useEffect } from 'react';
import * as amplitude from '@amplitude/analytics-browser';
import { sessionReplayPlugin } from '@amplitude/plugin-session-replay-browser';

export default function MyApp({ Component, pageProps }: AppProps) {
  useEffect(() => {
    amplitude.init('602ad263f8d91c6fd6aa2b04feb665a3');
    amplitude.track('APP_LOADED'); // Send log to Amplitude that the app is loaded
    const sessionReplayTracking = sessionReplayPlugin(); // Create and Install Session Replay Plugin
    amplitude.add(sessionReplayTracking);
  }, []);
  return <Component {...pageProps} />
};