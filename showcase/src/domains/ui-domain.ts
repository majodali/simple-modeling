import { createUIMetamodel, createUIDsl } from '../../../examples/ui/ui-metamodel';
import { uiToHtmlTransformer } from '../../../examples/ui/ui-to-html';
import { DomainConfig } from './domain-config';

export const uiDomain: DomainConfig = {
  id: 'ui',
  label: 'UI Layout',
  metamodel: createUIMetamodel(),
  dsl: createUIDsl(),
  transformer: uiToHtmlTransformer,
  previewIsHtml: true,
  sampleText: `screen LoginScreen
  container header column 8
    label appTitle "My App"
    label subtitle "Please sign in"
  container form column 12
    label emailLabel "Email"
    input emailInput "Enter your email"
    label passwordLabel "Password"
    input passwordInput "Enter your password"
    button submitBtn "Log In" => onSubmit -> HomeScreen

screen HomeScreen
  container main column 16
    label greeting "Welcome back!"
    container actions row 8
      button profileBtn "Profile" => showProfile
      button settingsBtn "Settings" => showSettings
      button logoutBtn "Log Out" => onLogout -> LoginScreen
`,
};
