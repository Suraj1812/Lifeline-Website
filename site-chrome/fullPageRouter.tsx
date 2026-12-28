import React from 'react';
import { Router, createPath, type Navigator, type To } from 'react-router-dom';

// Blog pages are server-rendered documents, so every navigation from the chrome is a full page load.
// Links still render real hrefs, which keeps modifier-clicks and "open in new tab" working.
const href = (to: To) => (typeof to === 'string' ? to : createPath(to));
const fullPageNavigator: Navigator = {
  createHref: href,
  push: to => window.location.assign(href(to)),
  replace: to => window.location.replace(href(to)),
  go: delta => window.history.go(delta),
};

interface Props {
  pathname: string;
  search?: string;
  hash?: string;
  children: React.ReactNode;
}

export default function FullPageRouter({ pathname, search = '', hash = '', children }: Props) {
  return <Router location={{ pathname, search, hash }} navigator={fullPageNavigator}>{children}</Router>;
}
