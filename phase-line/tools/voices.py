"""Records the soldiers' voices. Speech comes from the Piper voices "denis" and "dmitri" (recordings in the public domain, CC0),
which are reshaped into six men and, for shouts, pushed higher, brighter and rougher. Every line is spoken several times; a Russian
speech recogniser listens to each take and the clearest one is kept.

  pip install sherpa-onnx==1.12.40 numpy scipy pyworld-prebuilt      (and ffmpeg)
  models from github.com/k2-fsa/sherpa-onnx/releases: tts-models/vits-piper-ru_RU-{denis,dmitri}-medium, asr-models/sherpa-onnx-nemo-ctc-giga-am-v2-russian-2025-04-19
  python voices.py MODELS WORK part 4      for part 0 to 3, then      python voices.py MODELS WORK join OUT
"""
import sys, os, re, json, glob, difflib, subprocess, numpy as np, scipy.signal as sg

# man: voice, length of the throat (smaller is a bigger man), pitch
MEN = [('denis', 1.0, 1.0), ('dmitri', 1.0, 1.04), ('denis', .93, .86), ('dmitri', 1.07, 1.12), ('dmitri', .94, .9), ('denis', 1.06, 1.1)]
# key: how hard it is shouted (0 to 1), how many men record each line, the lines and what they mean
LINES = {
 'contact': (.8, 2, [('Контакт! Контакт!', 'Contact!'), ('Противник впереди!', 'Enemy ahead!'), ('Вижу противника!', 'I see the enemy!'), ('Вон они, в посадке!', 'There they are, in the tree line!'), ('Огонь! Открыть огонь!', 'Open fire!')]),
 'fight': (.7, 2, [('Прикрой, перезаряжаюсь!', 'Cover me, reloading!'), ('Патроны! Дай патроны!', 'Ammo, give me ammo!'), ('Держать позицию!', 'Hold the position!'), ('Не высовывайся!', 'Keep your head in!'), ('Бей короткими!', 'Short bursts!'), ('Слева! Слева обходят!', 'Left, they are coming round the left!'), ('Справа! Смотри справа!', 'Right, watch the right!'), ('Гранату! Давай гранату!', 'Grenade!'), ('Пулемёт, работай!', 'Machine gun, get to work!'), ('Прикрывай меня!', 'Cover me!')]),
 'incoming': (1, 3, [('Ложись! Всем лежать!', 'Get down, everyone down!'), ('Артиллерия! В укрытие!', 'Artillery, take cover!'), ('Прилёт! Все вниз!', 'Incoming, everyone down!'), ('Обстрел! Не вставать!', 'Shelling, stay down!')]),
 'drone': (.9, 2, [('Внимание, дрон!', 'Watch out, drone!'), ('Птичка! Птичка летит!', 'A bird is coming!'), ('Сбивай его! Сбивай!', 'Shoot it down!'), ('Летит! Летит на нас!', 'It is coming at us!')]),
 'armour': (.8, 2, [('Танк! Танк впереди!', 'Tank ahead!'), ('Броня! Гранатомёт сюда!', 'Armour, bring the launcher!'), ('Бей по гусеницам!', 'Hit the tracks!')]),
 'hurt': (1, 2, [('Я ранен! Медика!', 'I am hit, medic!'), ('Помогите! Нога!', 'Help, my leg!'), ('У нас раненый!', 'We have a wounded man!'), ('Тащи его сюда!', 'Drag him over here!'), ('Серёга! Серёга, держись!', 'Seryoga, hang on!')]),
 'back': (.9, 2, [('Отходим! Отходим!', 'Pull back!'), ('Назад! Все назад!', 'Back, everyone back!'), ('Их слишком много!', 'There are too many of them!')]),
 'pinned': (.9, 2, [('Головы не поднять!', 'I cannot raise my head!'), ('Нас прижали огнём!', 'We are pinned down!'), ('Дым! Нужен дым!', 'We need smoke!')]),
 'charge': (.95, 3, [('Вперёд! Вперёд!', 'Forward!'), ('Ура! Все за мной!', 'Hurrah, follow me!'), ('Пошли, пошли, пошли!', 'Go, go, go!'), ('Заходим! Быстрее!', 'Going in, faster!')]),
 'won': (.6, 2, [('Есть! Точка наша!', 'Yes, the position is ours!'), ('Закрепляемся, мужики!', 'Dig in here, lads!'), ('Отлично сработали!', 'Good work!')]),
 'kill': (.6, 2, [('Есть попадание!', 'Hit!'), ('Горит! Он горит!', 'It is burning!'), ('Минус один!', 'One less!')]),
 'ride': (.6, 2, [('Все на броню!', 'Everyone on the armour!'), ('По машинам!', 'Mount up!')]),
 'out': (.9, 2, [('С машины! Живо!', 'Off the vehicle, quick!'), ('Все наружу! Быстро!', 'Everyone out, fast!')]),
 'go': (.3, 2, [('Выдвигаемся.', 'Moving out.'), ('Принял, идём.', 'Understood, going.'), ('Пошли, мужики.', 'Come on, lads.'), ('Идём тихо, за мной.', 'Quietly, behind me.'), ('Есть, выполняю.', 'Yes, on it.')]),
 'dig': (.3, 2, [('Копай глубже.', 'Dig deeper.'), ('Давай, давай, копаем.', 'Come on, keep digging.')]),
 'supply': (.3, 2, [('Патроны привезли!', 'The ammo is here!'), ('Набивай магазины.', 'Fill your magazines.')]),
 'mutter': (0, 2, [('Тихо пока.', 'Quiet so far.'), ('Смотри в оба.', 'Keep your eyes open.'), ('Не нравится мне эта тишина.', 'I do not like this silence.'), ('Проверь оружие.', 'Check your weapon.')]),
 # Two men talking: question and answer by turns.
 'chat': (0, 2, [('Закурить есть?', 'Got a smoke?'), ('Последняя осталась.', 'Only the last one left.'), ('Видишь кого-нибудь?', 'See anyone?'), ('Пока никого.', 'Nobody yet.'), ('Как твоя рука?', 'How is your arm?'), ('Нормально, жить буду.', 'Fine, I will live.'), ('Вода осталась?', 'Any water left?'), ('Ещё полфляги есть.', 'Half a flask.'), ('Ты сегодня спал?', 'Did you sleep today?'), ('Час, не больше.', 'An hour, no more.'), ('Слышишь? Кажется, дрон.', 'Hear that? A drone, I think.'), ('Нет, показалось.', 'No, you imagined it.'), ('Из дома пишут?', 'Any news from home?'), ('Дочка в школу пошла.', 'My daughter started school.'), ('Холодно сегодня.', 'Cold today.'), ('Зимой хуже будет.', 'Winter will be worse.'), ('Долго нам тут сидеть?', 'How long do we sit here?'), ('Пока не сменят.', 'Until we are relieved.'), ('Что на ужин?', 'What is for supper?'), ('Опять тушёнка.', 'Tinned meat again.')]),
 'radio': (.15, 1, [('Берёза, я Клён, приём.', 'Birch, this is Maple, over.'), ('Клён, я Берёза, слышу хорошо.', 'Maple, this is Birch, loud and clear.'), ('Принял, выполняю.', 'Understood, carrying on.'), ('Наблюдаю движение.', 'I see movement.'), ('Доложите обстановку.', 'Report the situation.'), ('Всё спокойно, конец связи.', 'All quiet, out.'), ('Продолжаем движение.', 'We are moving on.')]),
}
def cast():  # every recording to make: key, line, man, text, force
    out, i = [], 0
    for k, (force, n, L) in LINES.items():
        for j, (text, _) in enumerate(L):
            for q in range(n): out.append((k, j, (i + q * 3 + (q > 1)) % 6, text, force))
            i += 1
    return out

def trim(x, fs, th=.012, pad=.03):
    n = int(.01 * fs); e = np.convolve(np.abs(x), np.ones(n) / n, 'same'); i = np.where(e > th * max(1e-6, np.abs(x).max()))[0]
    return x[max(0, i[0] - int(pad * fs)):min(len(x), i[-1] + int(pad * 2 * fs))] if len(i) else x

def reshape(x, fs, rng, tract, tone, force, drag):  # another man, another mood
    import pyworld as pw
    x = np.asarray(x, dtype=np.float64); f0, t = pw.harvest(x, fs, f0_floor=60, f0_ceil=400); sp = pw.cheaptrick(x, f0, t, fs); ap = pw.d4c(x, f0, t, fs); v = f0 > 0
    if v.any():
        m = np.exp(np.log(f0[v]).mean()); f = np.zeros_like(f0); f[v] = tone * (f0[v] / m) ** (1 + .25 * force)
        wob = np.convolve(rng.standard_normal(len(f0)), np.ones(3) / 3, 'same'); f0 = np.clip(np.where(f > 0, f * (1 + .012 * wob * (1 + force)), 0), 0, 430)
    n = sp.shape[1]; fr = np.arange(n) * fs / 2 / (n - 1); idx = np.clip(np.arange(n) / (tract * (1 + .1 * force * np.exp(-(fr / 900) ** 2))), 0, n - 1); lo = idx.astype(int); hi = np.minimum(lo + 1, n - 1); w = idx - lo
    sp = np.exp(np.log(sp[:, lo] + 1e-16) * (1 - w) + np.log(sp[:, hi] + 1e-16) * w)
    sp = sp * 10 ** (np.interp(np.log2(np.maximum(fr, 40)), np.log2([40, 250, 700, 1500, 3200, 5000, 11025]), np.array([-8, -6, 0, 8, 11, 6, 0]) * force) / 10); ap = np.clip(ap + .1 * force * (fr / 8000), 0, 1)
    if drag and v.any():  # draw out the last vowel
        e = np.where(v)[0][-1]; s = e
        while s > 0 and v[s - 1]: s -= 1
        s = max(s, e - 24); pos = np.concatenate([np.arange(s), np.linspace(s, e, int((e - s) * (1 + drag))), np.arange(e, len(f0))]).astype(int); f0, sp, ap = f0[pos], sp[pos], ap[pos]
    y = trim(pw.synthesize(f0.copy(order='C'), sp.copy(order='C'), ap.copy(order='C'), fs), fs); y = sg.sosfilt(sg.butter(2, 170 if force else 90, 'high', fs=fs, output='sos'), y)
    k = int(.03 * fs); env = np.sqrt(np.convolve(y * y, np.ones(k) / k, 'same')) + 1e-4; y = y * (env / env.max()) ** (-.25 - .25 * force); y /= np.abs(y).max() + 1e-9
    if force: y = np.tanh(y * (1 + 1.8 * force))
    k = int(.008 * fs); y[:k] *= np.linspace(0, 1, k); y[-k * 2:] *= np.linspace(1, 0, k * 2); return y / np.abs(y).max() * .89

def record(models, work, part, parts):
    import sherpa_onnx as so; R = so.OfflineRecognizer.from_nemo_ctc(model=glob.glob(models + '/asr/model*.onnx')[0], tokens=models + '/asr/tokens.txt', num_threads=1); T = {}
    for v in {m[0] for m in MEN}: d = f'{models}/{v}/'; T[v] = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=f'{d}ru_RU-{v}-medium.onnx', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data', noise_scale=.75, noise_scale_w=.9), num_threads=1)))
    def heard(x):
        x = sg.resample_poly(np.concatenate([np.zeros(7350), x, np.zeros(11025)]), 320, 441); s = R.create_stream(); s.accept_waveform(16000, x.astype(np.float32)); R.decode_stream(s); return s.result.text.strip().lower()
    bare = lambda s: re.sub('[^а-я]', '', s.lower().replace('ё', 'е')); same = lambda a, b: difflib.SequenceMatcher(None, bare(a), bare(b)).ratio()
    for i, (k, j, man, text, force) in list(enumerate(cast()))[part::parts]:
        name = f'{work}/{k}-{j}-{man}'
        if os.path.exists(name + '.npy'): continue
        voice, tract, pitch = MEN[man]; rng = np.random.default_rng(i); best = (-1,)
        for take in range(10):
            a = T[voice].generate(text, speed=.94 + .03 * (take % 5)); y = reshape(np.array(a.samples), a.sample_rate, rng, tract, (112 + 125 * force) * pitch * rng.uniform(.96, 1.05), force, .4 * force); h = heard(y); c = same(text, h)
            if c > best[0]: best = (c, h, y)
            if c >= .97 and take > 0: break
        np.save(name, best[2].astype(np.float32)); open(name + '.txt', 'w').write(f'{best[0]:.2f}\t{text}\t{best[1]}')

def join(work, out, fs=22050, gap=.25, least=.8):  # one sound file, and a list of where every line is in it
    sound, clips, t = [np.zeros(int(gap * fs))], [], gap
    for k, j, man, text, force in cast():
        name = f'{work}/{k}-{j}-{man}'
        if float(open(name + '.txt').read().split('\t')[0]) < least: continue
        y = np.load(name + '.npy'); clips.append([k, j, man, round(t, 3), round(len(y) / fs, 3)]); sound += [y, np.zeros(int(gap * fs))]; t += (len(y) + int(gap * fs)) / fs
    raw = (np.concatenate(sound) * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(fs), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', out + '.mp3'], input=raw, check=True)
    json.dump({'clips': clips}, open(out + '.json', 'w'), separators=(',', ':')); print(len(clips), 'lines,', round(t), 'seconds,', os.path.getsize(out + '.mp3') // 1000, 'KB')

if __name__ == '__main__':
    models, work, what, last = sys.argv[1:5]; os.makedirs(work, exist_ok=True); join(work, last) if what == 'join' else record(models, work, int(what), int(last))
