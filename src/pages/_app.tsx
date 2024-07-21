import '../app/globals.css';
import type { AppProps } from 'next/app'
import Head from 'next/head';
import React, { useEffect } from 'react';
import * as amplitude from '@amplitude/analytics-browser';
 
export default function MyApp({ Component, pageProps }: AppProps) {
  useEffect(() => {
    amplitude.init('602ad263f8d91c6fd6aa2b04feb665a3');
    amplitude.logEvent('APP_LOADED');
  }, []);
  return <Component {...pageProps} />
};