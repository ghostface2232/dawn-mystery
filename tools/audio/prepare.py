"""Build the mono foley library from the Kenney CC0 source packs with ffmpeg."""
import argparse
from array import array
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[2]
RATE = 24000
parser = argparse.ArgumentParser()
parser.add_argument('sources', type=Path)
args = parser.parse_args()
destination = ROOT / 'public/assets/audio/foley'
destination.mkdir(parents=True, exist_ok=True)

def read(pack, name):
    source = args.sources / ('kenney-' + pack) / (name + '.ogg')
    pcm = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(source),
                                   '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'])
    return array('f', pcm)

def render(name, layers):
    output = array('f')
    for pack, take, offset, speed, volume, limit in layers:
        data = read(pack, take)
        # Trim the source's leading quiet so short transients land on the action.
        first = next((i for i, value in enumerate(data) if abs(value) > 0.008), 0)
        first = max(0, first - 72)
        count = min(int(limit * RATE), int((len(data) - first) / speed))
        start = round(offset * RATE)
        output.extend([0] * max(0, start + count - len(output)))
        for i in range(count):
            index = first + i * speed
            left = int(index)
            blend = index - left
            sample = data[left] * (1 - blend) + data[min(left + 1, len(data) - 1)] * blend
            output[start + i] += sample * volume * min(1, i / 48, (count - 1 - i) / 320)
    peak = max(map(abs, output))
    normalized = array('f', (sample * 0.82 / peak for sample in output))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ac', '1',
                    '-ar', str(RATE), '-i', '-', '-c:a', 'libvorbis', '-q:a', '5',
                    str(destination / (name + '.ogg'))], input=normalized.tobytes(), check=True)

def rpg(name, offset=0, speed=1, volume=1, limit=2):
    return ('rpg-audio', name, offset, speed, volume, limit)

def impact(name, offset=0, speed=1, volume=1, limit=2):
    return ('impact-sounds', name, offset, speed, volume, limit)

for i in range(4):
    render('carpet-' + str(i), [impact(f'footstep_carpet_{i:03}')])
    render('steel-' + str(i), [impact(f'footstep_concrete_{i:03}'), impact(f'impactPlate_light_{i:03}', .018, .78, .34, .44)])
for i in range(3):
    render('page-' + str(i), [rpg('bookFlip' + str(i + 1))])
render('push', [rpg('doorOpen_1', 0, .86)])
render('closer', [rpg('creak2', 0, .69), rpg('cloth1', .21, .85, .15)])
render('latch', [rpg('metalLatch', 0, 1.1, 1, .13), rpg('metalClick', .16, .77, .58, .25)])
render('locker', [rpg('metalLatch'), impact('impactTin_medium_002', .31, .78, .72)])
render('stamp', [impact('impactWood_medium_002', 0, .78), rpg('bookPlace1', .016, 1.1, .56, .31)])
render('shutter', [rpg('metalClick', 0, 1.55, .9, .035), impact('impactSoft_medium_000', .038, 1.6, .72, .06), rpg('metalClick', .084, 1.18, .68, .08)])

