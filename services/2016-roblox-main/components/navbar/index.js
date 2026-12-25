import React, { useRef } from "react";
import { createUseStyles } from "react-jss";
import { getTheme, themeType } from "../../services/theme";
import AuthenticationStore from "../../stores/authentication";
import LoginModalStore from "../../stores/loginModal";
import NavigationStore from "../../stores/navigation";
import NavSideBar from "../navSidebar";
import LoggedInArea from "./components/loggedinArea";
import LoginArea from "./components/loginArea";
import Logo from "./components/logo";
import NavigationLinks from "./components/navigationLinks";
import Search from "./components/search";
import Navbar2021 from "./components/Navbar2021"; // 2021
import { is2021 } from "../../services/siteYear";
import SyntaxSubNav from "./components/syntaxSubNav";

const useNavBarStyles = createUseStyles({
  navbar: {
    backgroundColor: p => p.theme === themeType.syntax ? '#1f1f1f' : p.theme === themeType.obc2016 ? '#393939' : p.theme === themeType.korone ? '#8A5149' : '#0074BD',
    borderBottomColor: p => p.theme === themeType.syntax ? '#1f1f1f' : p.theme === themeType.korone ? '#8A5149' : undefined,
    paddingTop: '6px',
    paddingBottom: '3px',
  },
  navContainer: {
    maxWidth: '100%!important',
    paddingTop: '0',
    paddingBottom: '0',
  },
  leftContainer: {

  },
  row: {
    width: '100%',
  },
  wrapper: {
    marginBottom: '40px',
    maxWidth: '100vw',
    overflow: 'auto',
    '@media(max-width: 991px)': {
      marginBottom: '98px',
    }
  },
});

const Navbar = () => {
  const theme = getTheme();
  const isSyntax = theme === themeType.syntax;
  const s = useNavBarStyles({
    theme: theme,
  });
  const authStore = AuthenticationStore.useContainer();
  const mainNavBarRef = useRef(null);

  return <div className={s.wrapper + ' navbar-wrapper-main' + (isSyntax ? ' syn-wrapper' : '')}>
    <nav className={`navbar fixed-top navbar-expand-lg ${s.navbar}` + (isSyntax ? ' syn-navbar' : '')} ref={mainNavBarRef}>
      <div className={`${s.navContainer} container`}>
        <div className={`${s.row} row`}>
          <div className='col-12 col-lg-8'>
            <div className={`${s.row} row`}>
              {is2021(theme, themeType) ? <>
                <Logo></Logo>
                <div className='col' style={{ display: 'flex', minWidth: 0 }}><Navbar2021></Navbar2021></div>
              </> : <>
                <Logo></Logo>
                <NavigationLinks></NavigationLinks>
                {isSyntax ? null : <Search></Search>}
              </>}
            </div>
          </div>
          <div className='col-12 col-lg-4'>
            {authStore.isPending ? null : authStore.isAuthenticated ? <LoggedInArea></LoggedInArea> : <LoginArea></LoginArea>}
          </div>
        </div>
      </div>
    </nav>
    {isSyntax ? <SyntaxSubNav></SyntaxSubNav> : (authStore.isAuthenticated && <NavSideBar mainNavBarRef={mainNavBarRef}></NavSideBar>)}
  </div>
}

export default Navbar;
