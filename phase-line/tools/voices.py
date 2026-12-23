"""Records the soldiers' voices, one sound file per nation. Speech comes from Piper voices whose recordings are in the public domain (CC0):
"denis" and "dmitri" for Russian, "mykyta" and "tetiana" for Ukrainian, "joe", "bryce", "norman" and "kristin" for English, "mc_speech" and "gosia" for Polish, "john" too for the Americans,
"issai" for Kazakh (KazakhTTS2 by ISSAI, Nazarbayev University, CC BY 4.0, which asks to be credited), "thorsten" for German (angry when he shouts), and "pierre" for French, which is
the exception: UPMC Pierre, recorded by Pierre Chauvin, is CC BY-SA 4.0, so the French recordings carry that licence too. They are reshaped into six people and, for shouts, pushed higher,
brighter and rougher. Every line is spoken several times; a speech recogniser listens to each take and the clearest one is kept.

  pip install sherpa-onnx==1.12.40 onnxruntime numpy scipy pyworld-prebuilt      (and ffmpeg)
  models from github.com/k2-fsa/sherpa-onnx/releases, unpacked into MODELS:
    denis, dmitri: tts-models/vits-piper-ru_RU-{denis,dmitri}-medium      asr: asr-models/sherpa-onnx-nemo-ctc-giga-am-v2-russian-2025-04-19
    de/de_DE-thorsten_emotional-medium, ca/en_US-{joe,bryce,norman,john,kristin}-medium, ca/fr_FR-upmc-medium: tts-models/vits-piper- and the same name
    pl/pl_PL-{mc_speech,gosia}-medium: tts-models/vits-piper- and the same name
    uk-ukrainian_tts-medium: tts-models/vits-piper-uk_UA-ukrainian_tts-medium      asr-uk: asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8
    kk/vits-piper-kk_KZ-issai-high: tts-models/ and the same name      kk/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12: asr-models/ and the same name
  python voices.py ukraine MODELS WORK part 4      for part 0 to 3, then      python voices.py ukraine MODELS WORK join OUT
"""
import sys, os, re, json, unicodedata, glob, difflib, subprocess, numpy as np, scipy.signal as sg

# who speaks: voice, length of the throat (smaller is a bigger man), pitch
MEN = {'russia': [('denis', 1.0, 1.0), ('dmitri', 1.0, 1.04), ('denis', .93, .86), ('dmitri', 1.07, 1.12), ('dmitri', .94, .9), ('denis', 1.06, 1.1)],
       'ukraine': [('mykyta', 1.0, 1.0), ('mykyta', .93, .86), ('mykyta', 1.07, 1.14), ('mykyta', .97, 1.07), ('mykyta', 1.04, .92), ('tetiana', 1.0, 1.52)],
       'canada': [('joe', 1.0, 1.0), ('pierre', 1.0, 1.03), ('pierre', .93, .88), ('bryce', 1.0, 1.05), ('norman', .97, .9), ('kristin', 1.0, 1.5)],
       'poland': [('mc_speech', 1.03, .94), ('mc_speech', 1.0, 1.0), ('mc_speech', .92, .86), ('mc_speech', 1.05, 1.13), ('mc_speech', .97, 1.07), ('gosia', 1.0, 1.5)],
       'usa': [('joe', 1.0, .98), ('bryce', .97, .94), ('norman', 1.03, 1.04), ('john', 1.0, 1.0), ('joe', .92, .85), ('kristin', 1.0, 1.52)],
       'nato': [('thorsten', 1.0, 1.0), ('thorsten', .92, .86), ('thorsten', 1.06, 1.13), ('john', 1.0, 1.0), ('thorsten', .96, 1.06), ('kristin', 1.0, 1.48)],
       'kazakhstan': [('issai_m2', 1.0, 1.0), ('issai_m1', 1.0, .95), ('issai_m2', .93, .87), ('issai_m1', 1.05, 1.1), ('dmitri', 1.0, 1.03), ('issai_f1', 1.0, 1.5)]}
SECOND = {('canada', 'pierre'), ('nato', 'john'), ('nato', 'kristin'), ('kazakhstan', 'dmitri')}  # speakers of an army's second language
PACE = {'joe': 1.12, 'thorsten': 1.3, 'john': 1.36, 'gosia': 1.38, 'mc_speech': 1.12, 'bryce': 1.5, 'norman': 1.28, 'kristin': 1.3}  # slow talkers, hurried along
PIPER = {'denis': 'denis/ru_RU-denis-medium', 'dmitri': 'dmitri/ru_RU-dmitri-medium', 'pierre': 'ca/fr_FR-upmc-medium/fr_FR-upmc-medium', 'thorsten': 'de/de_DE-thorsten_emotional-medium/de_DE-thorsten_emotional-medium', **{v: f'ca/en_US-{v}-medium/en_US-{v}-medium' for v in ('joe', 'bryce', 'norman', 'john', 'kristin')}, **{v: f'pl/pl_PL-{v}-medium/pl_PL-{v}-medium' for v in ('mc_speech', 'gosia')}, **{v: 'kk/vits-piper-kk_KZ-issai-high/kk_KZ-issai-high' for v in ('issai_m1', 'issai_m2', 'issai_f1')}}
# key: how hard it is shouted (0 to 1), how many men record each line, the lines and what they mean
RUSSIAN = {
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
UKRAINIAN = {
 'contact': [('Контакт! Контакт!', 'Contact!'), ('Ворог попереду!', 'Enemy ahead!'), ('Бачу противника!', 'I see the enemy!'), ('Он вони, в посадці!', 'There they are, in the tree line!'), ('Вогонь! Відкрити вогонь!', 'Open fire!')],
 'fight': [('Прикрий, перезаряджаюсь!', 'Cover me, reloading!'), ('Набої! Дай набої!', 'Ammo, give me ammo!'), ('Тримати позицію!', 'Hold the position!'), ('Не висовуйся!', 'Keep your head in!'), ('Бий короткими!', 'Short bursts!'), ('Зліва! Зліва обходять!', 'Left, they are coming round the left!'), ('Справа! Дивись справа!', 'Right, watch the right!'), ('Гранату! Давай гранату!', 'Grenade!'), ('Кулемет, працюй!', 'Machine gun, get to work!'), ('Прикривай мене!', 'Cover me!')],
 'incoming': [('Лягай! Всім лежати!', 'Get down, everyone down!'), ('Артилерія! В укриття!', 'Artillery, take cover!'), ('Виліт! Всі вниз!', 'They have fired, everyone down!'), ('Обстріл! Не вставати!', 'Shelling, stay down!')],
 'drone': [('Увага, дрон!', 'Watch out, drone!'), ('Пташка! Пташка летить!', 'A bird is coming!'), ('Збивай його! Збивай!', 'Shoot it down!'), ('Летить! Летить на нас!', 'It is coming at us!')],
 'armour': [('Танк! Танк попереду!', 'Tank ahead!'), ('Броня! Гранатомет сюди!', 'Armour, bring the launcher!'), ('Бий по гусеницях!', 'Hit the tracks!')],
 'hurt': [('Я поранений! Медика!', 'I am hit, medic!'), ('Допоможіть! Нога!', 'Help, my leg!'), ('У нас поранений!', 'We have a wounded man!'), ('Тягни його сюди!', 'Drag him over here!'), ('Сашко! Сашко, тримайся!', 'Sashko, hang on!')],
 'back': [('Відходимо! Відходимо!', 'Pull back!'), ('Назад! Всі назад!', 'Back, everyone back!'), ('Їх забагато!', 'There are too many of them!')],
 'pinned': [('Голови не підняти!', 'I cannot raise my head!'), ('Нас притисли вогнем!', 'We are pinned down!'), ('Дим! Потрібен дим!', 'We need smoke!')],
 'charge': [('Вперед! Вперед!', 'Forward!'), ('Слава Україні! За мною!', 'Glory to Ukraine, follow me!'), ('Пішли, пішли, пішли!', 'Go, go, go!'), ('Заходимо! Швидше!', 'Going in, faster!')],
 'won': [('Є! Позиція наша!', 'Yes, the position is ours!'), ('Закріплюємось, хлопці!', 'Dig in here, lads!'), ('Чудова робота!', 'Great work!')],
 'kill': [('Є влучання!', 'Hit!'), ('Горить! Він горить!', 'It is burning!'), ('Мінус один!', 'One less!')],
 'ride': [('Всі на броню!', 'Everyone on the armour!'), ('По машинах!', 'Mount up!')],
 'out': [('З машини! Швидко!', 'Off the vehicle, quick!'), ('Всі назовні! Бігом!', 'Everyone out, run!')],
 'go': [('Висуваємось.', 'Moving out.'), ('Прийняв, ідемо.', 'Understood, going.'), ('Пішли, хлопці.', 'Come on, lads.'), ('Йдемо тихо, за мною.', 'Quietly, behind me.'), ('Плюс, виконую.', 'Copy, on it.')],
 'dig': [('Копай глибше.', 'Dig deeper.'), ('Давай, давай, копаємо.', 'Come on, keep digging.')],
 'supply': [('Набої привезли!', 'The ammo is here!'), ('Набивай магазини.', 'Fill your magazines.')],
 'mutter': [('Поки тихо.', 'Quiet so far.'), ('Дивись уважно.', 'Keep your eyes open.'), ('Не подобається мені ця тиша.', 'I do not like this silence.'), ('Перевір зброю.', 'Check your weapon.')],
 'chat': [('Кава є?', 'Got any coffee?'), ('Зараз зварю.', 'I will make some.'), ('Бачиш когось?', 'See anyone?'), ('Поки нікого.', 'Nobody yet.'), ('Як твоя рука?', 'How is your arm?'), ('Нормально, жити буду.', 'Fine, I will live.'), ('Вода лишилась?', 'Any water left?'), ('Ще пів фляги є.', 'Half a flask.'), ('Ти сьогодні спав?', 'Did you sleep today?'), ('Годину, не більше.', 'An hour, no more.'), ('Чуєш? Здається, дрон.', 'Hear that? A drone, I think.'), ('Ні, здалося.', 'No, you imagined it.'), ('З дому пишуть?', 'Any news from home?'), ('Донька в школу пішла.', 'My daughter started school.'), ('Холодно сьогодні.', 'Cold today.'), ('Взимку гірше буде.', 'Winter will be worse.'), ('А де наш кіт?', 'Where is our cat?'), ('У бліндажі спить.', 'Asleep in the dugout.'), ('Що на вечерю?', 'What is for supper?'), ('Борщ волонтери привезли.', 'The volunteers brought borscht.')],
 'radio': [('Калина, я Дуб, прийом.', 'Kalyna, this is Oak, over.'), ('Дуб, я Калина, чую добре.', 'Oak, this is Kalyna, loud and clear.'), ('Плюс, прийняв.', 'Copy, understood.'), ('Спостерігаю рух.', 'I see movement.'), ('Доповідай обстановку.', 'Report the situation.'), ("Все спокійно, кінець зв'язку.", 'All quiet, out.'), ('Продовжуємо рух.', 'We are moving on.')],
}
# The Canadian Army works in both of its languages: the first is said by the English speakers, the second by the French speakers.
CANADIAN = {
 'contact': [('Contact front!', 'Contact devant!'), ('Enemy, dead ahead!', 'Ennemi droit devant!'), ("I see them, two o'clock!", 'Je les vois, à deux heures!'), ('Tree line! In the tree line!', 'Dans les arbres! Dans les arbres!'), ('Open fire! Open fire!', 'Ouvrez le feu! Tirez!')],
 'fight': [("Cover me, I'm reloading!", 'Couvre-moi, je recharge!'), ('I need ammo over here!', "J'ai besoin de munitions!"), ('Hold the line, boys!', 'Tenez la position!'), ('Keep your head down!', 'Garde la tête baissée!'), ('Short bursts! Short bursts!', 'Courtes rafales! Courtes rafales!'), ("On the left! They're on the left!", 'À gauche! Ils sont à gauche!'), ('Watch the right side!', 'Surveille la droite!'), ('Grenade! Frag out!', 'Grenade! Attention, grenade!'), ('Get that machine gun going!', 'Fais parler la mitrailleuse!'), ("I've got you covered! Go!", 'Je te couvre! Vas-y!')],
 'incoming': [('Incoming! Everybody get down!', 'Couchez-vous! Tout le monde au sol!'), ('Artillery! Take cover!', 'Mettez-vous tous à couvert!'), ('Shells coming in! Hit the dirt!', 'Ça tombe! Tout le monde à terre!'), ('Stay down! Stay down!', 'Restez au sol! Restez au sol!')],
 'drone': [("Watch out! There's a drone overhead!", 'Attention! Un drone au-dessus!'), ("Eyes up! We've got a drone!", 'Regardez en haut! Un drone!'), ('Shoot it down! Shoot it down!', 'Abattez-le! Abattez-le!'), ("It's coming right at us!", 'Il fonce droit sur nous!')],
 'armour': [('Tank! Enemy tank!', 'Attention, un char ennemi!'), ('Armour! Bring up the Carl Gustaf!', 'Blindé! Amène le Carl Gustaf!'), ('Hit the tracks!', 'Vise les chenilles!')],
 'hurt': [("I'm hit! Medic!", 'Je suis touché! Infirmier!'), ('Help me! My leg!', 'Aidez-moi! Ma jambe!'), ('Man down! Man down!', 'On a un blessé! Un blessé!'), ('Drag him over here!', 'Amenez-le par ici!'), ('Stay with me, Mac!', 'Reste avec moi, Martin!')],
 'back': [('Fall back! Everybody, fall back!', 'Allez, repliez-vous!'), ('Pull back! Everybody move!', 'On recule! Tout le monde recule!'), ("There's too many of them!", 'Ils sont trop nombreux!')],
 'pinned': [("I can't get my head up!", 'Impossible de lever la tête!'), ("We're pinned down!", 'On est cloués au sol!'), ('Smoke! We need smoke!', 'De la fumée! Il faut de la fumée!')],
 'charge': [('Go, go, go!', 'Allez, on fonce!'), ('On me! Follow me!', 'Suivez-moi! Suivez-moi!'), ('Move up! Keep moving!', 'Avancez! Avancez!'), ("We're going in!", 'On y va! On entre!')],
 'won': [('Position secure!', 'Position sécurisée!'), ('Dig in here, boys!', "On s'installe ici, les gars!"), ('Good work, everybody!', 'Beau travail, tout le monde!')],
 'kill': [('Good hit! Good hit!', 'En plein dessus!'), ("It's burning!", 'Il brûle! Il brûle!'), ('One less to worry about!', 'Ça en fait un de moins!')],
 'ride': [("Mount up! Let's go!", 'Embarquez! On y va!'), ('Get on! Get on!', 'Montez! Montez!')],
 'out': [('Dismount! Dismount!', 'Débarquez! Débarquez!'), ('Everybody out! Move!', 'Tout le monde dehors!')],
 'go': [('Moving out.', 'On se met en route.'), ('Roger, on our way.', 'Bien reçu, on y va.'), ("Let's go, boys.", 'Allez, les gars.'), ('Stay quiet, follow me.', 'En silence, suivez-moi.'), ('Understood. Moving now.', 'Compris, on avance.')],
 'dig': [('Dig deeper.', 'Creuse plus profond.'), ('Come on, keep digging.', 'Allez, on continue de creuser.')],
 'supply': [("Ammo's here!", 'Les munitions sont arrivées!'), ('Fill your magazines.', 'Remplissez vos chargeurs.')],
 'mutter': [('Quiet so far.', "C'est calme pour l'instant."), ('Keep your eyes open.', 'Gardez les yeux ouverts.'), ("I don't like this. It's too quiet.", "J'aime pas ça. C'est trop tranquille."), ('Check your weapon.', 'Vérifie ton arme.')],
 'chat': [('Got any coffee left?', 'Il reste du café?'), ('Just the cold stuff.', 'Juste du café froid.'), ('You see anything?', 'Tu vois quelque chose?'), ('Nothing yet.', "Rien pour l'instant."), ("How's the arm?", 'Comment va ton bras?'), ("It's fine, I'll live.", 'Je vais survivre.'), ('So, who won the hockey game?', 'Qui a gagné le match de hockey?'), ("Don't ask. We lost again.", 'Demande pas. On a encore perdu.'), ('Did you get any sleep?', 'As-tu dormi un peu?'), ('An hour, maybe.', 'Une heure, peut-être.'), ('You hear that? Sounds like a drone.', 'Tu entends ça? On dirait un drone.'), ("No, that's just the wind.", "Non, c'est juste le vent."), ('Any word from home?', 'Des nouvelles de la maison?'), ('My daughter lost her first tooth.', 'Ma fille a perdu sa première dent.'), ('Cold today, eh?', 'Il fait froid, hein?'), ('You call this cold?', 'Tu appelles ça du froid?'), ('How long are we out here?', 'On reste ici combien de temps?'), ('Until somebody tells us.', "Jusqu'à nouvel ordre."), ("What's for supper?", "Qu'est-ce qu'on mange ce soir?"), ('Rations. Again.', 'Encore des rations.')],
 'radio': [('Alpha one, this is Bravo two, over.', 'Alpha un, ici Bravo deux, à vous.'), ('Bravo two, I hear you loud and clear.', 'Bravo deux, je vous reçois cinq sur cinq.'), ('Roger that, moving now.', 'Bien reçu, on avance.'), ('I have movement to the north.', 'Je vois du mouvement au nord.'), ('Send me a report.', 'Envoyez votre rapport.'), ('All quiet here, out.', 'Rien à signaler, terminé.'), ('We are moving forward.', "On continue d'avancer.")],
}
POLISH = {
 'contact': [('Kontakt! Kontakt z przodu!', 'Contact front!'), ('Wróg na wprost!', 'Enemy dead ahead!'), ('Widzę ich, na godzinie drugiej!', "I see them, two o'clock!"), ('Są tam, w lesie!', 'They are in the woods, in the tree line!'), ('Ognia! Otworzyć ogień!', 'Open fire!')],
 'fight': [('Osłaniaj mnie, przeładowuję!', 'Cover me, reloading!'), ('Amunicja! Dajcie amunicję!', 'Ammo, give me ammo!'), ('Utrzymać pozycję!', 'Hold the position!'), ('Nie wychylaj się!', 'Keep your head in!'), ('Krótkimi seriami!', 'Short bursts!'), ('Z lewej! Obchodzą nas z lewej!', 'Left, they are coming round the left!'), ('Uważaj na prawą stronę!', 'Watch the right side!'), ('Granat! Rzucam granat!', 'Throwing a grenade!'), ('Karabin maszynowy, ognia!', 'Machine gun, fire!'), ('Osłaniam cię! Biegnij!', 'I have you covered, run!')],
 'incoming': [('Padnij! Wszyscy na ziemię!', 'Get down, everyone on the ground!'), ('Artyleria! Kryć się!', 'Artillery, take cover!'), ('Ostrzał! Wszyscy do okopu!', 'They are shelling us, everyone down!'), ('Nie wstawać! Leżeć!', 'Do not get up, stay down!')],
 'drone': [('Uwaga, dron!', 'Watch out, drone!'), ('Uwaga! Nad nami dron!', 'Drone above us!'), ('Zestrzelić go! Strzelaj!', 'Shoot it down, fire!'), ('Leci prosto na nas!', 'It is coming right at us!')],
 'armour': [('Uwaga, czołg na wprost!', 'Tank ahead!'), ('Pancerka! Granatnik do mnie!', 'Armour, bring me the launcher!'), ('Bij po gąsienicach!', 'Hit the tracks!')],
 'hurt': [('Jestem ranny! Medyk!', 'I am hit, medic!'), ('Pomocy! Moja noga!', 'Help, my leg!'), ('Mamy rannego!', 'We have a wounded man!'), ('Ciągnij go tutaj!', 'Drag him over here!'), ('Trzymaj się, Tomek!', 'Hang on, Tomek!')],
 'back': [('Wycofać się! Wycofać się!', 'Pull back!'), ('Do tyłu! Wszyscy do tyłu!', 'Back, everyone back!'), ('Jest ich za dużo!', 'There are too many of them!')],
 'pinned': [('Nie mogę podnieść głowy!', 'I cannot raise my head!'), ('Przygwoździli nas ogniem!', 'They have us pinned down!'), ('Potrzebny nam dym!', 'Smoke, we need smoke!')],
 'charge': [('Naprzód! Naprzód!', 'Forward!'), ('Za mną! Do ataku!', 'Follow me, attack!'), ('Dalej, dalej, dalej!', 'Go, go, go!'), ('Wchodzimy! Szybciej!', 'Going in, faster!')],
 'won': [('Pozycja zajęta!', 'Position taken!'), ('Okopać się tutaj, chłopaki!', 'Dig in here, lads!'), ('Dobra robota, wszyscy!', 'Good work, everyone!')],
 'kill': [('Trafiony! Dobry strzał!', 'Hit, good shot!'), ('Pali się! Pali się!', 'It is burning!'), ('Jeden mniej!', 'One less!')],
 'ride': [('Do wozu! Ruszamy!', 'Into the vehicle, we are off!'), ('Wsiadać! Szybko!', 'Mount up, quick!')],
 'out': [('Z wozu! Szybko!', 'Off the vehicle, quick!'), ('Wszyscy na zewnątrz! Biegiem!', 'Everyone out, run!')],
 'go': [('Ruszamy.', 'Moving out.'), ('Przyjąłem, idziemy.', 'Understood, going.'), ('Chodźcie, chłopaki.', 'Come on, lads.'), ('Po cichu, za mną.', 'Quietly, behind me.'), ('Zrozumiałem, wykonuję.', 'Understood, on it.')],
 'dig': [('Musisz kopać głębiej.', 'Dig deeper.'), ('Dawaj, dawaj, kopiemy dalej.', 'Come on, keep digging.')],
 'supply': [('Amunicja dojechała!', 'The ammo is here!'), ('Ładujcie magazynki.', 'Fill your magazines.')],
 'mutter': [('Na razie spokój.', 'Quiet so far.'), ('Miejcie oczy otwarte.', 'Keep your eyes open.'), ('Nie podoba mi się ta cisza.', 'I do not like this silence.'), ('Sprawdź broń.', 'Check your weapon.')],
 'chat': [('Jest jeszcze kawa?', 'Any coffee left?'), ('Tylko zimna.', 'Only cold.'), ('Widzisz coś?', 'See anything?'), ('Na razie nic.', 'Nothing yet.'), ('Jak twoja ręka?', 'How is your arm?'), ('W porządku, przeżyję.', 'Fine, I will live.'), ('Kto wygrał mecz?', 'Who won the match?'), ('Nie pytaj. Znowu przegraliśmy.', 'Do not ask. We lost again.'), ('Udało ci się przespać?', 'Did you manage to sleep?'), ('Może godzinę.', 'An hour, maybe.'), ('Słyszysz? To chyba dron.', 'Hear that? A drone, I think.'), ('Nie, to tylko wiatr.', 'No, just the wind.'), ('Masz wieści z domu?', 'Any news from home?'), ('Córka poszła do szkoły.', 'My daughter started school.'), ('Zimno dzisiaj.', 'Cold today.'), ('Zimą będzie gorzej.', 'Winter will be worse.'), ('Co dzisiaj na obiad?', 'What is for dinner today?'), ('Znowu konserwa.', 'Tinned meat again.'), ('Babcia przysłała pierogi.', 'Grandma sent pierogi.'), ('No to dawaj, nie gadaj!', 'Then hand them over, stop talking!')],
 'radio': [('Orzeł, tu Wisła, odbiór.', 'Eagle, this is Vistula, over.'), ('Wisła, tu Orzeł, słyszę cię dobrze.', 'Vistula, this is Eagle, I hear you well.'), ('Przyjąłem, ruszamy.', 'Understood, moving.'), ('Widzę ruch na północy.', 'I see movement to the north.'), ('Podaj swoją sytuację.', 'Report your situation.'), ('Wszystko spokojnie, bez odbioru.', 'All quiet, out.'), ('Idziemy dalej do przodu.', 'We are moving on.')],
}
AMERICAN = {
 'contact': [("Contact! Twelve o'clock!", ''), ('Enemy infantry, straight ahead!', ''), ('I see them, right there!', ''), ("They're in the tree line!", ''), ('Light them up! Open fire!', '')],
 'fight': [('Cover me! I got to reload!', ''), ("I'm almost out! Throw me a mag!", ''), ('Hold this position!', ''), ('Keep your head down!', ''), ('Keep those guns talking!', ''), ("They're flanking us on the left!", ''), ('Watch that right flank!', ''), ('Fire in the hole! Grenade!', ''), ('Get that machine gun up here!', ''), ('Covering fire! Move, move!', '')],
 'incoming': [('Incoming! Get down, get down!', ''), ('Artillery! Find some cover!', ''), ('Take cover! Take cover now!', ''), ('Stay down! Do not move!', '')],
 'drone': [('Drone! Everybody get down!', ''), ("Heads up! There's a drone up there!", ''), ('Shoot that thing down!', ''), ("It's diving on us! Run!", '')],
 'armour': [('Tank! We got a tank!', ''), ('Get the Carl Gustaf up here!', ''), ('Hit it again! Hit it again!', '')],
 'hurt': [('Medic! I need a medic!', ''), ('I got hit! I need help!', ''), ('We got a man down!', ''), ('Get him behind cover!', ''), ('Come on, stay with me, man!', '')],
 'back': [('Fall back! Everybody, fall back!', ''), ('We got to move! Get out of here!', ''), ("There's too many of them!", '')],
 'pinned': [("We're pinned down over here!", ''), ("I can't move from here!", ''), ('Pop smoke! Get some smoke out!', '')],
 'charge': [("Let's go! Move, move, move!", ''), ('Follow me! Go, go!', ''), ('Push forward! Keep pushing!', ''), ('Get in there! Clear it out!', '')],
 'won': [('Area secure! We got it!', ''), ('Set up a perimeter right here!', ''), ('Outstanding work, guys!', '')],
 'kill': [("Nice shooting! That's a hit!", ''), ('That thing is burning!', ''), ('Target down!', '')],
 'ride': [("Load up! Let's roll!", ''), ('Everybody get on board!', '')],
 'out': [('Everybody out! Go, go!', ''), ('Get out and spread out!', '')],
 'go': [('Roger, moving out.', ''), ('Copy that, on the way.', ''), ("Alright, let's move.", ''), ('Stay low, follow me.', ''), ("Yes sir, we're on it.", '')],
 'dig': [('Get that hole deeper.', ''), ('Keep digging, almost there.', '')],
 'supply': [("Ammo's here, come and get it!", ''), ('Top off your magazines.', '')],
 'mutter': [('Nothing moving out there.', ''), ('Stay sharp, everybody.', ''), ("It's way too quiet.", ''), ('Check your gear.', '')],
 'chat': [('You got any coffee?', ''), ('Just the instant stuff.', ''), ('See anything out there?', ''), ('Nothing at all.', ''), ("How's your shoulder?", ''), ('It hurts, but it works.', ''), ('Did you catch the game?', ''), ('Yeah, we blew it in the fourth quarter.', ''), ('When did you last sleep?', ''), ('What day is it?', ''), ('Is that a drone?', ''), ("No, that's just a generator.", ''), ('Did you hear from your family?', ''), ('My son made the baseball team.', ''), ("Man, it's freezing out here.", ''), ('Should have joined the Navy.', ''), ('What did you get for chow?', ''), ("Chili mac, and I'm not trading.", ''), ('What are you doing when we get home?', ''), ('Sleeping for a week.', '')],
 'radio': [('Warrior six, this is Viper two, over.', ''), ('Viper two, this is Warrior six, go ahead.', ''), ('Roger, we are moving now.', ''), ('We have movement north of our position.', ''), ('Give me a status report.', ''), ('All clear here, out.', ''), ('Continuing the advance.', '')],
}
# A German-led battlegroup with two English speakers, who say the second.
GERMAN = {
 'contact': [('Kontakt! Kontakt vorne!', 'Contact front!'), ('Feind voraus!', 'Enemy ahead!'), ('Ich sehe sie, zwei Uhr!', "I see them, two o'clock!"), ('Da drüben, am Waldrand!', 'Over there, by the tree line!'), ('Feuer! Feuer frei!', 'Open fire! Fire at will!')],
 'fight': [('Gib mir Deckung, ich lade nach!', "Cover me, I'm reloading!"), ('Munition! Ich brauche Munition!', 'Ammo! I need ammo!'), ('Stellung halten!', 'Hold the position!'), ('Köpfe runter! Unten bleiben!', 'Keep your heads down!'), ('Kurze Feuerstöße!', 'Short bursts! Short bursts!'), ('Links! Sie kommen von links!', "Left! They're coming from the left!"), ('Rechte Seite sichern!', 'Cover the right side!'), ('Achtung, Handgranate!', 'Watch out, grenade!'), ('Maschinengewehr, Feuer frei!', 'Machine gun, open fire!'), ('Ich gebe dir Deckung! Lauf!', "I've got you covered! Run!")],
 'incoming': [('Runter! Alle auf den Boden!', 'Get down! Everybody on the ground!'), ('Artillerie! Volle Deckung!', 'Artillery! Take cover!'), ('Beschuss! Alle in Deckung!', 'Incoming! Everybody take cover!'), ('Liegen bleiben! Nicht aufstehen!', "Stay down! Don't get up!")],
 'drone': [('Achtung, Drohne!', 'Watch out, a drone!'), ('Eine Drohne! Direkt über uns!', "There's a drone right above us!"), ('Holt sie runter! Feuer!', 'Shoot it down! Shoot it!'), ('Die kommt genau auf uns zu!', "It's coming right at us!")],
 'armour': [('Panzer! Panzer voraus!', "Tank! There's a tank ahead!"), ('Panzerfaust nach vorne!', 'Get the rocket launcher up here!'), ('Zielt auf die Ketten!', 'Aim for the tracks!')],
 'hurt': [('Ich bin getroffen! Sani!', "I'm hit! I need a medic!"), ('Hilfe! Mein Bein!', 'Help me! My leg!'), ('Wir haben einen Verwundeten!', 'We have a man wounded!'), ('Zieht ihn hier rüber!', 'Pull him over here!'), ('Halt durch, Lukas!', 'Hang on, Lucas!')],
 'back': [('Zurück! Alle zurück!', 'Get back! Everybody get back!'), ('Ausweichen! Sofort ausweichen!', 'Fall back! Everybody, fall back!'), ('Das sind zu viele!', 'There are too many of them!')],
 'pinned': [('Ich kriege den Kopf nicht hoch!', "I can't get my head up!"), ('Wir liegen hier fest!', "We're pinned down!"), ('Nebel! Wir brauchen Nebel!', 'Smoke! We need smoke!')],
 'charge': [('Vorwärts! Vorwärts!', 'Forward! Go forward!'), ('Los! Mir nach!', 'Come on! Follow me!'), ('Los, los, los!', 'Go, go, go!'), ('Wir gehen rein! Schneller!', "We're going in! Faster!")],
 'won': [('Stellung genommen!', 'Position taken!'), ('Hier eingraben, Leute!', "Let's dig in right here!"), ('Gute Arbeit, Leute!', 'Good work, everyone!')],
 'kill': [('Treffer! Guter Schuss!', 'Good hit! Great shot!'), ('Der brennt! Der brennt!', "It's burning! It's burning!"), ('Einer weniger!', "That's one less!")],
 'ride': [('Aufsitzen! Es geht los!', "Mount up! Let's go!"), ('Alle rein! Schnell!', 'Everybody in! Quick!')],
 'out': [('Absitzen! Alle absitzen!', 'Get off! Everybody off!'), ('Alle raus! Beeilung!', 'Everybody out! Hurry!')],
 'go': [('Wir rücken vor.', "We're moving up."), ('Verstanden, sind unterwegs.', 'Understood, on our way.'), ("Auf geht's, Leute.", "Let's go, everyone."), ('Leise, mir nach.', 'Quietly, follow me.'), ('Jawohl, wird gemacht.', "Yes, we're on it.")],
 'dig': [('Wir müssen tiefer graben.', 'Dig a bit deeper.'), ('Weiter, weiter, nicht aufhören.', "Keep going, don't stop.")],
 'supply': [('Die Munition ist da!', 'The ammunition is here!'), ('Magazine auffüllen.', 'Fill your magazines.')],
 'mutter': [('Bis jetzt ist alles ruhig.', 'All quiet so far.'), ('Haltet die Augen offen.', 'Keep your eyes open.'), ('Diese Stille gefällt mir nicht.', "I don't like this silence."), ('Überprüf deine Waffe.', 'Check your weapon.')],
 'chat': [('Gibt es noch Kaffee?', 'Is there any coffee left?'), ('Nur noch kalten.', 'Only cold coffee.'), ('Siehst du irgendwas?', 'Do you see anything?'), ('Bisher gar nichts.', 'Nothing so far.'), ('Was macht dein Arm?', "How's your arm?"), ('Geht schon, ich überlebe es.', "It's fine, I'll live."), ('Wer hat gestern gewonnen?', 'Who won the match last night?'), ('Frag lieber nicht.', 'Better not ask.'), ('Hast du geschlafen?', 'Did you get any sleep?'), ('Vielleicht eine Stunde.', 'Maybe an hour.'), ('Hörst du das? Eine Drohne?', 'Do you hear that? Is it a drone?'), ('Nein, das ist nur der Wind.', "No, it's just the wind."), ('Gibt es Neues von zu Hause?', 'Any news from home?'), ('Meine Tochter kann jetzt laufen.', 'My daughter just started walking.'), ('Ganz schön kalt heute.', "It's pretty cold today."), ('Warte mal auf den Winter.', 'Just wait for the winter.'), ('Was gibt es heute zu essen?', "What's for dinner today?"), ('Schon wieder Linsensuppe.', 'Lentil soup again.'), ('Wann kommt endlich die Post?', 'When does the mail get here?'), ('Wenn die Drohnen weg sind.', 'When the drones are gone.')],
 'radio': [('Adler, hier Falke, kommen.', 'Eagle, this is Falcon, over.'), ('Falke, hier Adler, ich höre.', 'Falcon, this is Eagle, I hear you.'), ('Verstanden, wir rücken vor.', "Understood, we're moving up."), ('Ich sehe Bewegung im Norden.', 'I see movement to the north.'), ('Geben Sie mir die Lage.', 'Give me your situation.'), ('Hier ist alles ruhig, Ende.', 'All quiet here, out.'), ('Wir gehen weiter vor.', "We're moving on.")],
}
# Commands in the Kazakh army are given in Kazakh, and Russian is widely spoken in it too: the first is said by the Kazakh speakers, the second by the Russian speaker, the third is what it means.
KAZAKH = {
 'contact': [('Жау! Жау көрінді!', 'Контакт! Контакт!', 'Enemy sighted!'), ('Алда жау бар!', 'Противник впереди!', 'Enemy ahead!'), ('Жауды көріп тұрмын!', 'Вижу противника!', 'I see the enemy!'), ('Әне, ағаштардың арасында!', 'Вон они, в посадке!', 'There they are, among the trees!'), ('Оқ атыңдар! Атыңдар!', 'Огонь! Открыть огонь!', 'Open fire!')],
 'fight': [('Мені қорғап тұр, оқтап жатырмын!', 'Прикрой, перезаряжаюсь!', 'Cover me, reloading!'), ('Оқ! Оқ беріңдер!', 'Патроны! Дай патроны!', 'Ammo, give me ammo!'), ('Шепті ұстап тұрыңдар!', 'Держать позицию!', 'Hold the line!'), ('Басыңды көтерме!', 'Не высовывайся!', 'Keep your head down!'), ('Қысқа-қысқа ат!', 'Бей короткими!', 'Short bursts!'), ('Сол жақтан! Сол жақтан келе жатыр!', 'Слева! Слева обходят!', 'They are coming from the left!'), ('Оң жаққа! Оң жаққа қара!', 'Справа! Смотри справа!', 'Watch the right!'), ('Граната! Граната лақтыр!', 'Гранату! Давай гранату!', 'Throw a grenade!'), ('Пулемётші, оқ жаудыр!', 'Пулемёт, работай!', 'Gunner, let them have it!'), ('Мені қорғап тұр!', 'Прикрывай меня!', 'Cover me!')],
 'incoming': [('Жатыңдар! Бәрің жерге жатыңдар!', 'Ложись! Всем лежать!', 'Get down, everyone down!'), ('Артиллерия! Жасырыныңдар!', 'Артиллерия! В укрытие!', 'Artillery, take cover!'), ('Снаряд! Жерге жатыңдар!', 'Прилёт! Все вниз!', 'Incoming, hit the ground!'), ('Атқылап жатыр! Тұрмаңдар!', 'Обстрел! Не вставать!', 'Shelling, stay down!')],
 'drone': [('Абайлаңдар, дрон!', 'Внимание, дрон!', 'Watch out, drone!'), ('Дрон! Дрон ұшып келеді!', 'Птичка! Птичка летит!', 'A drone is coming!'), ('Дронды атып түсіріңдер!', 'Сбивай его! Сбивай!', 'Shoot the drone down!'), ('Бізге қарай ұшып келеді!', 'Летит! Летит на нас!', 'It is coming at us!')],
 'armour': [('Танк! Алда танк!', 'Танк! Танк впереди!', 'Tank ahead!'), ('Гранатомётші, бері кел!', 'Броня! Гранатомёт сюда!', 'Launcher, over here!'), ('Шынжыр табанын көзде!', 'Бей по гусеницам!', 'Aim for the tracks!')],
 'hurt': [('Жараландым! Дәрігер!', 'Я ранен! Медика!', 'I am hit, medic!'), ('Көмектесіңдер! Аяғым!', 'Помогите! Нога!', 'Help, my leg!'), ('Бізде жаралы бар!', 'У нас раненый!', 'We have a wounded man!'), ('Оны бері сүйре!', 'Тащи его сюда!', 'Drag him over here!'), ('Ерлан! Ерлан, шыда!', 'Серёга! Серёга, держись!', 'Yerlan, hang on!')],
 'back': [('Шегініңдер! Шегініңдер!', 'Отходим! Отходим!', 'Pull back!'), ('Артқа! Бәрің артқа!', 'Назад! Все назад!', 'Back, everyone back!'), ('Олар тым көп!', 'Их слишком много!', 'There are too many of them!')],
 'pinned': [('Басымызды көтере алмай жатырмыз!', 'Головы не поднять!', 'We cannot raise our heads!'), ('Бізді оқпен қысып тастады!', 'Нас прижали огнём!', 'We are pinned down!'), ('Түтін! Түтін керек!', 'Дым! Нужен дым!', 'We need smoke!')],
 'charge': [('Алға! Алға!', 'Вперёд! Вперёд!', 'Forward!'), ('Алға! Соңымнан еріңдер!', 'Ура! Все за мной!', 'Forward, follow me!'), ('Кеттік, кеттік, кеттік!', 'Пошли, пошли, пошли!', 'Go, go, go!'), ('Кіреміз! Тез, тез!', 'Заходим! Быстрее!', 'Going in, faster!')],
 'won': [('Болды! Бұл жер біздікі!', 'Есть! Точка наша!', 'Done, this place is ours!'), ('Осы жерде бекінеміз, жігіттер!', 'Закрепляемся, мужики!', 'Dig in here, lads!'), ('Жарайсыңдар, жігіттер!', 'Отлично сработали!', 'Well done, lads!')],
 'kill': [('Нысанаға дәл тиді!', 'Есть попадание!', 'Right on target!'), ('Жанып жатыр! Жанып жатыр!', 'Горит! Он горит!', 'It is burning!'), ('Тағы біреуі құлады!', 'Минус один!', 'Another one down!')],
 'ride': [('Бәрің машинаға!', 'Все на броню!', 'Everyone on the vehicle!'), ('Көлікке отырыңдар!', 'По машинам!', 'Mount up!')],
 'out': [('Машинадан түсіңдер! Тез!', 'С машины! Живо!', 'Off the vehicle, quick!'), ('Бәрің сыртқа! Шапшаң!', 'Все наружу! Быстро!', 'Everyone out, fast!')],
 'go': [('Қозғалдық.', 'Выдвигаемся.', 'Moving out.'), ('Түсіндім, барамыз.', 'Принял, идём.', 'Understood, going.'), ('Кеттік, жігіттер.', 'Пошли, мужики.', 'Come on, lads.'), ('Ақырын, менің соңымнан.', 'Идём тихо, за мной.', 'Quietly, behind me.'), ('Құп болады, орындаймын.', 'Есть, выполняю.', 'Yes sir, on it.')],
 'dig': [('Тереңірек қаз.', 'Копай глубже.', 'Dig deeper.'), ('Кәне, қаза беріңдер.', 'Давай, давай, копаем.', 'Come on, keep digging.')],
 'supply': [('Оқ-дәрі келді!', 'Патроны привезли!', 'The ammo is here!'), ('Оқжатарларды толтырыңдар.', 'Набивай магазины.', 'Fill your magazines.')],
 'mutter': [('Әзірге тыныш.', 'Тихо пока.', 'Quiet so far.'), ('Көзіңді ашып қара.', 'Смотри в оба.', 'Keep your eyes open.'), ('Маған бұл тыныштық ұнамайды.', 'Не нравится мне эта тишина.', 'I do not like this silence.'), ('Қаруыңды тексер.', 'Проверь оружие.', 'Check your weapon.')],
 'chat': [('Темекің бар ма?', 'Закурить есть?', 'Got a smoke?'), ('Соңғысы ғана қалды.', 'Последняя осталась.', 'Only the last one left.'), ('Біреуді көріп тұрсың ба?', 'Видишь кого-нибудь?', 'See anyone?'), ('Әзірге ешкім жоқ.', 'Пока никого.', 'Nobody yet.'), ('Қолың қалай?', 'Как твоя рука?', 'How is your arm?'), ('Жақсы, ештеңе етпейді.', 'Нормально, жить буду.', 'Fine, it is nothing.'), ('Су қалды ма?', 'Вода осталась?', 'Any water left?'), ('Жарты құты бар.', 'Ещё полфляги есть.', 'Half a flask.'), ('Бүгін ұйықтадың ба?', 'Ты сегодня спал?', 'Did you sleep today?'), ('Бір сағаттай ғана.', 'Час, не больше.', 'About an hour.'), ('Естіп тұрсың ба? Дрон сияқты.', 'Слышишь? Кажется, дрон.', 'Hear that? Sounds like a drone.'), ('Жоқ, саған солай көрінді.', 'Нет, показалось.', 'No, you imagined it.'), ('Үйден хабар бар ма?', 'Из дома пишут?', 'Any news from home?'), ('Қызым мектепке барды.', 'Дочка в школу пошла.', 'My daughter started school.'), ('Бүгін суық екен.', 'Холодно сегодня.', 'Cold today.'), ('Қыста бұдан да суық болады.', 'Зимой хуже будет.', 'It will be colder still in winter.'), ('Мұнда қанша отырамыз?', 'Долго нам тут сидеть?', 'How long do we sit here?'), ('Бізді ауыстырғанша.', 'Пока не сменят.', 'Until we are relieved.'), ('Кешке не жейміз?', 'Что на ужин?', 'What is for supper?'), ('Бешбармақ болса ғой.', 'Опять тушёнка.', 'If only it were beshbarmak.')],
 'radio': [('Қыран, мен Барыс, қабылда.', 'Берёза, я Клён, приём.', 'Eagle, this is Snow Leopard, over.'), ('Барыс, мен Қыран, жақсы естимін.', 'Клён, я Берёза, слышу хорошо.', 'Snow Leopard, this is Eagle, loud and clear.'), ('Түсіндім, орындаймын.', 'Принял, выполняю.', 'Understood, carrying on.'), ('Қозғалысты байқап тұрмын.', 'Наблюдаю движение.', 'I see movement.'), ('Жағдайды баянда.', 'Доложите обстановку.', 'Report the situation.'), ('Бәрі тыныш, байланыс соңы.', 'Всё спокойно, конец связи.', 'All quiet, out.'), ('Қозғалысты жалғастырамыз.', 'Продолжаем движение.', 'We are moving on.')],
}
SCRIPT = {'russia': RUSSIAN, **{n: {k: (*RUSSIAN[k][:2], L) for k, L in S.items()} for n, S in {'ukraine': UKRAINIAN, 'canada': CANADIAN, 'poland': POLISH, 'usa': AMERICAN, 'nato': GERMAN, 'kazakhstan': KAZAKH}.items()}}
SHE = {'Я поранений! Медика!': 'Я поранена! Медика!', 'Прийняв, ідемо.': 'Прийняла, ідемо.', 'Плюс, прийняв.': 'Плюс, прийняла.', 'Jestem ranny! Medyk!': 'Jestem ranna! Medyk!', 'Przyjąłem, idziemy.': 'Przyjęłam, idziemy.', 'Zrozumiałem, wykonuję.': 'Zrozumiałam, wykonuję.', 'Przyjąłem, ruszamy.': 'Przyjęłam, ruszamy.'}  # said by a woman
def cast(who):  # every recording to make: key, line, man, text, force
    out, i = [], 0
    for k, (force, n, L) in SCRIPT[who].items():
        for j, (text, second, *_) in enumerate(L):
            for q in range(n): man = (i + q * 3 + (q > 1)) % 6; out.append((k, j, man, SHE.get(text, text) if MEN[who][man][0] in ('tetiana', 'gosia') else second if (who, MEN[who][man][0]) in SECOND else text, force))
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

def engines(who, models):  # what speaks and what listens: say(voice, text, speed) and R
    import sherpa_onnx as so
    nemo = lambda: so.OfflineRecognizer.from_nemo_ctc(model=glob.glob(models + '/asr/model*.onnx')[0], tokens=models + '/asr/tokens.txt', num_threads=1)
    if who == 'russia': R = nemo()
    elif who == 'kazakhstan': d = models + '/kk/sherpa-onnx-omnilingual-asr-1600-languages-300M-ctc-int8-2025-11-12/'; R = {'dmitri': nemo(), '': so.OfflineRecognizer.from_omnilingual_asr_ctc(model=d + 'model.int8.onnx', tokens=d + 'tokens.txt', num_threads=1)}
    else: d = models + '/asr-uk/'; R = so.OfflineRecognizer.from_transducer(encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx', joiner=d + 'joiner.int8.onnx', tokens=d + 'tokens.txt', model_type='nemo_transducer', num_threads=1)
    if who != 'ukraine':
        T = {}
        for v in {m[0] for m in MEN[who]}: f = f'{models}/{PIPER[v]}'; d = f[:f.rindex('/') + 1]; T[v] = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(vits=so.OfflineTtsVitsModelConfig(model=f + '.onnx', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data', noise_scale=.75, noise_scale_w=.9), num_threads=1)))
        def say(v, text, speed, force=0): a = T[v].generate(text, sid={'pierre': 1, 'thorsten': 1 if force else 4, 'issai_m1': 1, 'issai_f1': 4}.get(v, 0), speed=speed); x = np.array(a.samples); return x if a.sample_rate == 22050 else sg.resample_poly(x, 22050, a.sample_rate)
        return say, R
    import onnxruntime as ort  # this voice reads letters, not phonemes
    f = models + '/uk-ukrainian_tts-medium/uk_UA-ukrainian_tts-medium.onnx'; M = json.load(open(f + '.json')); ids, sid = M['phoneme_id_map'], M['speaker_id_map']; o = ort.SessionOptions(); o.intra_op_num_threads = 1; N = ort.InferenceSession(f, o)
    def say(v, text, speed, force=0):
        p = [1, 0] + [q for c in unicodedata.normalize('NFD', text.lower()) for q in (*ids[c], 0)] + [2]
        return N.run(None, {'input': np.array([p], np.int64), 'input_lengths': np.array([len(p)], np.int64), 'scales': np.array([.7, 1 / (speed * 1.48), .85], np.float32), 'sid': np.array([sid[v]], np.int64)})[0].squeeze()
    return say, R

def record(who, models, work, part, parts, fs=22050):
    say, ears = engines(who, models)
    def heard(x, voice):
        R = ears.get(voice, ears.get('')) if isinstance(ears, dict) else ears
        x = sg.resample_poly(np.concatenate([np.zeros(7350), x, np.zeros(11025)]), 320, 441); s = R.create_stream(); s.accept_waveform(16000, x.astype(np.float32)); R.decode_stream(s); return s.result.text.strip().lower()
    bare = lambda s: ''.join(c for c in s.lower().replace('ё', 'е') if c.isalpha()); same = lambda a, b: difflib.SequenceMatcher(None, bare(a), bare(b)).ratio()
    for i, (k, j, man, text, force) in list(enumerate(cast(who)))[part::parts]:
        name = f'{work}/{k}-{j}-{man}'
        if os.path.exists(name + '.npy'): continue
        voice, tract, pitch = MEN[who][man]; rng = np.random.default_rng(i); best = (-1,)
        for take in range(10):
            y = reshape(say(voice, text, (.94 + .03 * (take % 5)) * PACE.get(voice, 1), force), fs, rng, tract, (112 + 125 * force) * pitch * rng.uniform(.96, 1.05), force, .4 * force); h = heard(y, voice); c = same(text, h)
            if c > best[0]: best = (c, h, y)
            if c >= .97 and take > 0: break
        np.save(name, best[2].astype(np.float32)); open(name + '.txt', 'w').write(f'{best[0]:.2f}\t{text}\t{best[1]}')

def join(who, work, out, fs=22050, gap=.22, least=.8):  # one sound file, and a list of where every line is in it
    sound, clips, t = [np.zeros(int(gap * fs))], [], gap
    for k, j, man, text, force in cast(who):
        name = f'{work}/{k}-{j}-{man}'
        if float(open(name + '.txt').read().split('\t')[0]) < least: continue
        y = np.load(name + '.npy'); clips.append([k, j, man, round(t, 3), round(len(y) / fs, 3)]); sound += [y, np.zeros(int(gap * fs))]; t += (len(y) + int(gap * fs)) / fs
    raw = (np.concatenate(sound) * 32767).astype('<i2').tobytes(); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(fs), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-map_metadata', '-1', out + '.mp3'], input=raw, check=True)
    json.dump({'clips': clips}, open(out + '.json', 'w'), separators=(',', ':')); print(len(clips), 'lines,', round(t), 'seconds,', os.path.getsize(out + '.mp3') // 1000, 'KB')

if __name__ == '__main__':
    who, models, work, what, last = sys.argv[1:6]; os.makedirs(work, exist_ok=True); join(who, work, last) if what == 'join' else record(who, models, work, int(what), int(last))
