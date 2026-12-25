// Site Year: '2016' (по умолчанию) или '2021'. Хранится так же, как тема: в localStorage.
const siteYearType = { y2016: '2016', y2021: '2021', default: '2016' };

const hasStorage = () => typeof window !== 'undefined' && !!window.localStorage;

const getSiteYear = () => {
  if (!hasStorage()) return siteYearType.default;
  const v = localStorage.getItem('rbx_site_year_v1');
  return v === siteYearType.y2021 ? siteYearType.y2021 : siteYearType.default;
};

const setSiteYear = (year) => {
  if (!hasStorage()) return;
  localStorage.setItem('rbx_site_year_v1', year === siteYearType.y2021 ? siteYearType.y2021 : siteYearType.y2016);
};

// 2021-вид не применяется поверх тёмной темы Syntax
const is2021 = (theme, themeTypes) => getSiteYear() === siteYearType.y2021 && theme !== themeTypes.syntax;

export { getSiteYear, setSiteYear, siteYearType, is2021 };
