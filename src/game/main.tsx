import { render } from 'preact';
import { Overlay } from '../ui/Overlay';
import { u } from '../content/ui';
import { host } from './host';
import { World } from './world';
import './scene.css';

document.title = u.title;
render(<Overlay host={host} worldControls={<World />} />, document.getElementById('root')!);
