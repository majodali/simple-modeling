import { createStateMachineMetamodel, createStateMachineDsl } from '../../../examples/statemachine/statemachine-metamodel';
import { stateMachineToDotTransformer } from '../../../examples/statemachine/statemachine-to-dot';
import { DomainConfig } from './domain-config';

export const stateMachineDomain: DomainConfig = {
  id: 'statemachine',
  label: 'State Machine',
  metamodel: createStateMachineMetamodel(),
  dsl: createStateMachineDsl(),
  transformer: stateMachineToDotTransformer,
  previewIsHtml: false, // DOT is rendered as <pre> text
  sampleText: `statemachine TrafficLight
  state Red initial
  state Yellow normal
  state Green normal
  transition redToGreen Red -> Green "timer 30s"
  transition greenToYellow Green -> Yellow "timer 25s"
  transition yellowToRed Yellow -> Red "timer 5s"

statemachine Turnstile
  state Locked initial
  state Unlocked normal
  transition insertCoin Locked -> Unlocked "coin inserted"
  transition pushArm Unlocked -> Locked "arm pushed"
`,
};
