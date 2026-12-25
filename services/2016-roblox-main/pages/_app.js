import '../styles/globals.css';
import '../styles/helpers/textHelpers.css';
import 'bootstrap/dist/css/bootstrap.min.css';
// Roblox CSS
import '../styles/roblox/icons.css';
import '../styles/syntaxTheme.css';
import '../styles/year2021.css';
import Navbar from '../components/navbar';
import React, {useEffect, useState} from 'react';
import Head from 'next/head';
import Footer from '../components/footer';
import dayjs from '../lib/dayjs';
import NextNProgress from "nextjs-progressbar";
import LoginModalStore from '../stores/loginModal';
import AuthenticationStore from '../stores/authentication';
import NavigationStore from '../stores/navigation';
import { getTheme, themeType } from '../services/theme';
import { getSiteYear } from '../services/siteYear';
import MainWrapper from '../components/mainWrapper';
import GlobalAlert from '../components/globalAlert';
import ThumbnailStore from "../stores/thumbnailStore";
import getFlag from "../lib/getFlag";
import Chat from "../components/chat";

const STOP_BANNER = String.raw`
      _______      _________      _____       ______     _
     / _____ \    |____ ____|    / ___ \     | ____ \   | |
    / /     \_\       | |       / /   \ \    | |   \ \  | |
    | |               | |      / /     \ \   | |   | |  | |
    \ \______         | |      | |     | |   | |___/ /  | |
     \______ \        | |      | |     | |   |  ____/   | |
            \ \       | |      | |     | |   | |        | |
     _      | |       | |      \ \     / /   | |        |_|
    \ \_____/ /       | |       \ \___/ /    | |         _
     \_______/        |_|        \_____/     |_|        |_|

     Keep your account safe! Do not paste any text here.

     If someone is asking you to paste text here then you're
     giving someone access to your account, your gear, and
     your ROBUX.

     To learn more about keeping your account safe you can go to

     https://en.help.roblox.com/hc/en-us/articles/203313380-Account-Security-Theft-Keeping-your-Account-Safe-`;

function printStopBanner() {
  console.log(STOP_BANNER);
}

if (typeof window !== 'undefined') {
  printStopBanner();
}

function RobloxApp({ Component, pageProps }) {
  // Чистка консоли: глушит console.error / console.warn / Uncaught (in promise)
  // и периодически вызывает console.clear() (это убирает и сетевые 404 от браузера),
  // после чего баннер STOP печатается заново.
  // Работает только в продакшене, чтобы не мешать разработке.
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;

    const originalError = console.error;
    const originalWarn = console.warn;
    console.error = () => {};
    console.warn = () => {};

    const stop = (e) => e.preventDefault();
    window.addEventListener('unhandledrejection', stop);
    window.addEventListener('error', stop);

    const clean = () => {
      console.clear();
      printStopBanner();
    };
    clean();
    const id = setInterval(clean, 3000);

    return () => {
      clearInterval(id);
      window.removeEventListener('unhandledrejection', stop);
      window.removeEventListener('error', stop);
      console.error = originalError;
      console.warn = originalWarn;
    };
  }, []);

  // set theme:
  // jss globals apparently don't support parameters/props, so the only way to do a dynamic global style is to either append a <style> element, use setAttribute(), or append a css file.
  // @ts-ignore
  useEffect(() => {
    const el = typeof window !== 'undefined' && document.getElementsByTagName('body');
    if (el && el.length) {
      const theme = getTheme();
      const divBackground = theme === themeType.syntax ? '#1a1a1a' : theme === themeType.obc2016 ? 'url(/img/Unofficial/obc_theme_2016_bg.png) repeat-x #222224' : document.getElementById('theme-2016-enabled') ? '#e3e3e3' : '#fff';
      el[0].setAttribute('style', 'background: ' + divBackground);
      if (theme === themeType.syntax) el[0].classList.add('theme-syntax'); else el[0].classList.remove('theme-syntax');
      if (getSiteYear() === '2021') el[0].classList.add('year-2021'); else el[0].classList.remove('year-2021');
      if (theme === themeType.korone) el[0].style.setProperty('--theme-accent', '#8A5149');
    }
  }, [pageProps]);

  // Скрыть навбар сайта в WebView Roblox Android App
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.userAgent) {
      const ua = navigator.userAgent;
      if (ua.includes('ROBLOX Android App') || ua.includes('Roblox')) {
        document.body.classList.add('webview-roblox');
      }
    }
  }, []);

  // Рендер аватара игрока (рисует картинку из RIg.obj и сохраняет её)
  useEffect(() => {
    if (document.getElementById('avatar-renderer')) return;
    const s = document.createElement('script');
    s.id = 'avatar-renderer'; s.src = '/avatar-renderer.js';
    document.body.appendChild(s);
  }, []);

  return <div>
    <Head>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin={''} />
      <title>{pageProps.title || 'ROBLOX'}</title>
      <link rel='icon' type="image/vnd.microsoft.icon" href='/favicon.ico' />
      <meta name='viewport' content='width=device-width, initial-scale=1' />
    </Head>
    <AuthenticationStore.Provider>
      <LoginModalStore.Provider>
        <NavigationStore.Provider>
          <Navbar/>
        </NavigationStore.Provider>
      </LoginModalStore.Provider>
      <GlobalAlert />
      <MainWrapper>
        {getFlag('clientSideRenderingEnabled', false) ? <NextNProgress options={{showSpinner: false}} color='#fff' height={2} /> : null}
        <ThumbnailStore.Provider>
          <Component {...pageProps} />
          <Chat />
        </ThumbnailStore.Provider>
      </MainWrapper>
      <Footer/>
    </AuthenticationStore.Provider>
  </div>
}

export default RobloxApp;
