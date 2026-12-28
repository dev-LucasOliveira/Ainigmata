// Toda a escrita do jogo. Prefixos: "I|" Inês no rádio, "F|" a fita, "N|" Noa em voz alta, sem prefixo = o que você percebe.
export const PLANE = {
  hook: 'Você já esteve nesta ilha. Só não se lembra.',
  captain: 'Comandante: "Noite limpa, lua cheia. Pousamos em quarenta minutos."',
  belt: 'Soltar o cinto', walk: 'Andar até a porta',
  lines: ['Cinco paraquedas. Quatro pessoas já correram.', 'Sobrou um.', 'A mulher da 23C segura a mesma alça que você.'],
  take: 'Puxar a alça', give: 'Soltar a alça',
  after: { take: ['Ela solta antes de você puxar.'], give: ['O avião não espera ninguém decidir.'] },
  wear: 'Vestir a mochila', pull: 'Puxar a argola',
  fall: 'Lá embaixo, uma ilha. Uma luz acesa.', sea: 'Alguém segura o seu pulso.',
}
export const WAKE = {
  first: ['Sal na boca. Chuva no rosto. Areia.', 'Você veste um colete salva-vidas que não é seu. No peito, à caneta: 23C.', 'Há pegadas na areia. Elas entram no mar. Nenhuma volta.'],
  again: ['Sal na boca. Chuva no rosto. Areia.', 'O colete. 23C. As pegadas que entram no mar.', 'Desta vez, você sabe onde procurar.'],
  call: ['I|Noa? Noa, responde.', 'O rádio está perto da fogueira. Você não disse seu nome a ninguém.'],
}
// spot: onde a ação aparece. late / soon: o que dizer quando não dá mais, ou ainda não dá.
export const ACTION_TEXT = {
  fogueira: { spot: 'fogo', label: 'Salvar a brasa', late: 'A brasa morreu. Só cinza molhada.', lines: ['Você cobre a brasa com o corpo e sopra até a garganta arder.', 'Pega. O calor dói nas mãos antes de aliviar.', 'Na pedra ao lado há onze riscos, em grupos de cinco. O último ainda tem pó.', 'Debaixo da lona, dois lugares para sentar. Um deles está marcado com o peso de alguém.', 'Um caderno encharcado. Perto do fogo, talvez seque.'] },
  diario: { spot: 'fogo', label: 'Ler o caderno seco', lines: ['As folhas se soltam uma a uma. A letra é apressada, inclinada para a esquerda.', '"Dia 3. A Inês contou o meu dia para mim outra vez. Eu ri nas mesmas partes, ela disse."', '"Dia 6. Ela divide a comida em três: a minha, a dela, a de amanhã."', '"Noite 9. Resgate confirmado. Um ponto, um pouso. Posição enviada:"', 'As coordenadas não são as da rocha onde o rádio dela chama. São as da estação.', 'Você pega o lápis e escreve o seu nome embaixo. A letra é a mesma.'] },
  comida: { spot: 'armadilha', label: 'Procurar comida', lines: ['Um laço de corda entre duas raízes. Suas mãos o desfazem antes de você entender como.', 'Dentro do tronco oco há latas, embrulhadas num pano. Bem escondidas, longe da praia.', '"Dia 5. Não contei para ela", diz um bilhete preso na tampa. "É só por garantia."', 'Você come com os dedos. A força volta antes da vergonha.', 'Guarde o desenho do nó: duas voltas e a ponta por dentro. Ele não cede.'] },
  frutinha: { spot: 'armadilha', label: 'Provar as frutinhas azuis', late: 'Os bichos já levaram as frutinhas.', lines: ['São doces. Quase doces demais.', 'Você come mais seis para ter certeza.', 'A areia, lá longe, começa a aplaudir.'] },
  acampar: { spot: 'armadilha', label: 'Montar um abrigo aqui', lines: ['Lona, quatro galhos, o nó certo. A água para de cair na sua cabeça.', 'Você arruma as latas por tamanho. Depois por cor.', 'Põe uma pedra na entrada. Fica bom. Fica muito bom.'] },
  destrocos: { spot: 'cauda', label: 'Vasculhar a cauda do avião', late: 'A maré cobriu a entrada. Só a deriva aparece, e some.', lines: ['A água bate no joelho dentro da cabine. Os cintos boiam.', 'Um cabide na parede, com cinco ganchos. A placa diz: PARAQUEDAS, 26 UNIDADES.', 'Preso ao manifesto, um memorando: "Vinte e um retirados para reduzir peso. Aprovado."', 'Você leva a corda e um telefone por satélite sem bateria.', 'O resto da carga são caixas e caixas do mesmo livro: SEJA O PROTAGONISTA DA SUA VIDA. Você guarda um. Pelo peso, serve de arma.'] },
  cinto: { spot: 'cauda', label: 'Sentar na poltrona 23C', late: 'A poltrona está debaixo d’água.', lines: ['O assento ainda reclina.', 'Ao sentar, um alto-falante com bateria própria acorda: "Senhores passageiros, apertem os cintos."', 'Você aperta. Dá uma paz enorme obedecer a alguém.'] },
  ines1: { spot: 'radio', label: 'Responder a ela', lines: ['I|Até que enfim. Está inteiro o que dá para estar inteiro?', 'N|Como você sabe o meu nome?', 'I|Você me contou.', 'Você não contou. Você teria se lembrado.', 'I|Sou a Inês. Estou numa pedra, do outro lado do canal, com uma perna que virou opinião. Atendi ambulância por trinta anos, então pode falar comigo que eu não me assusto.', 'I|Não dorme agora. Eu tinha um jeito de não deixar você... de não deixar as pessoas dormirem.', 'Ela cantarola. Cinco notas, entre os chiados: *sol, mi, lá, sol, dó*.', 'I|Boba, né? Gruda.'] },
  ines2: { spot: 'radio', label: 'Perguntar da ambulância', lines: ['I|Trinta anos. Quer uma história boa ou uma verdadeira?', 'Você não responde. O chiado preenche o espaço. Ela também espera.', 'I|Um rapaz, sozinho, num acidente. Eu disse: fica na linha, vai dar tudo certo.', 'I|A ambulância foi para a rua errada. Mesmo nome, outro bairro.', 'I|Ele ficou *onze minutos* na linha comigo. Falou de um cachorro. Nos últimos dois, só eu falei.', 'I|Desde então eu digo o que sei e o que não sei. Aquela frase, nunca mais. Pedi para você também não dizer.', 'N|Pediu quando?', 'I|...Olha a chuva, Noa. Está mudando de lado.'] },
  vigilia: { spot: 'radio', label: 'Ficar na linha com ela a noite toda', lines: ['Você vira o bote de borracha sobre a cabeça, senta e segura o botão.', 'I|Você não tem que ir a algum lugar?', 'N|Não.', 'I|Mentira ruim. Gostei.', 'Vocês falam de sopa. De elevador parado. Do cachorro do rapaz.'] },
  confessar: { spot: 'radio', label: 'Dizer a ela o que você fez', lines: ['N|Eu dei a minha posição. Era para ser a sua.', 'O chiado dura tanto que você olha se a luz do rádio apagou.', 'I|Eu sei. Eu estava ouvindo.', 'N|Por que você não disse?', 'I|Disse. Hoje, duas vezes. Nas duas você desligou e correu. Resolvi esperar você chegar com as suas pernas.', 'I|No avião você teve cinco segundos. Ruim é quando dá tempo de pensar.', 'I|Mas é a primeira vez que é você que me conta. Isso eu não sabia que ia acontecer.'] },
  estacao: { spot: 'fita', label: 'Ouvir a fita', lines: ['Um bilhete preso ao gravador: OUÇA ANTES DE FALAR COM ELA.', 'Você aperta o botão.', '@TAPE', 'O dedo ainda está no botão. A voz na fita é a sua.'] },
  tranca1: { spot: 'painel', label: 'Tocar as cinco notas', puzzle: 'song', lines: ['A gaveta do painel salta com um estalo. O registro da estação, noite 9.', '"UM PONTO, UM POUSO. CONFIRME." Depois, na sua letra, uma posição.', 'É daqui. É desta sala. Embaixo, riscado até furar o papel: *a Ponta, onde ela está*.', 'O combinado era ela. Você deu a sua.'] },
  tranca2: { spot: 'relogio', label: 'Acertar o relógio parado', puzzle: 'clock', lines: ['O vidro do relógio abre. Atrás, folhas dobradas: rascunhos, na sua letra.', '"Inês está ferida e" riscado. "Inês pode estar" riscado. "Não confie na Inês." Sublinhado duas vezes.', 'Na margem: "Mais firme. Eu vou saber se eu hesitar."', 'A fita não era um aviso. Era um presente para a pessoa que ia acordar: a inocência.'] },
  tranca3: { spot: 'gravador2', label: 'Dizer a frase que ela proibiu', puzzle: 'phrase', lines: ['O cofre pede uma voz. Você segura o rádio aberto, para ela ouvir.', 'N|Vai dar tudo certo.', 'I|...Eu te pedi para nunca dizer isso.', 'O cofre abre. Uma fita sem etiqueta.', 'F|Eu dei a minha posição. Depois gravei uma mentira, porque eu sabia que ia esquecer e queria acordar inocente.', 'F|Deixei a mentira na mesa. Sem ouvir, você não ia acreditar que foi capaz.', 'F|Não achei a peça. Vou tentar ir nadando. Se eu voltar para a praia sem saber de nada, você é a parte de mim que ainda não fez isso.', 'F|Escuta ela.', 'As pegadas entravam no mar. Você olha o colete. Você não estava fugindo.'] },
  apagar: { spot: 'gravador2', label: 'Queimar tudo e gravar por cima', lines: ['O registro queima primeiro. Os rascunhos, depois.', 'Você põe uma fita limpa. Pigarreia. Mais firme.', 'N|Se você está ouvindo isto, você esqueceu de novo.'] },
  peca: { spot: 'cova', label: 'Cavar entre as raízes', lines: ['Suas mãos já estão sujas de terra. A cabeça esqueceu o lugar. O corpo, não.', 'Um pano, um saco plástico, um nó de duas voltas. Dentro, a vela do gerador.', 'Alguém não queria que a energia voltasse. Alguém com as suas unhas.'], known: ['Você vai direto à raiz certa, sem procurar. Um pano, um saco plástico, um nó de duas voltas.', 'A vela do gerador. Onde você deixou.'] },
  gerador: { spot: 'gerador', label: 'Montar a peça e dar a partida', lines: ['A vela entra com meia volta. Primeiro puxão: nada. Segundo: uma tosse.', 'No terceiro, a estação inteira respira. As lâmpadas acendem amarelas, uma de cada vez.'] },
  ligar_sac: { spot: 'mesa', label: 'Carregar o telefone e ligar para a companhia aérea', lines: ['O telefone por satélite acende. Há um número no verso, em relevo dourado.', '"Bem-vindo! Para emergências em terra, tecle um. No mar, tecle dois."', 'Você olha para a praia. Pensa bastante. Tecla dois.', '"Sua queda é muito importante para nós."'] },
  ponte: { spot: 'canal', label: 'Refazer a passarela', puzzle: 'knot', late: 'A maré já passa por cima das estacas. Não há onde amarrar.', lines: ['Você atravessa pelas pedras com a corda na cintura, amarra do outro lado e volta.', 'As tábuas aguentam. Range tudo, mas aguentam.', 'I|Tem alguém batendo madeira às três da manhã. Ou é o meu vizinho, ou é você.'] },
  nadar: { spot: 'canal', label: 'Nadar até ela', lines: ['A água fecha o peito como uma porta. Você conta as braçadas em voz alta.', 'No meio do canal o colete segura você, como já segurou antes.', 'Pedra. Joelho. Depois, uma mão que você conhece de um avião.'] },
  bilhetes: { spot: 'mesa', label: 'Escrever bilhetes para não esquecer', lines: ['"Você é Noa." Bom começo. "Não confie na fita." Você cola na parede.', '"Confie na fita (ver bilhete 4)." "Quem escreveu o bilhete 4?"', 'O apito no ouvido vem e vai. Sempre que passa, há mais bilhetes.'] },
  tx_silencio: { spot: 'mesa', label: 'Ouvir o piloto e não dizer nada', lines: ['"Estação, aqui é o resgate. Confirmo a última posição enviada. Se houver mudança, fale agora."', 'O botão está debaixo do seu polegar.', 'Dez segundos de chiado.', '"Entendido. A caminho da estação."'] },
  tx_dela: { spot: 'mesa', label: 'Dar a posição de Inês', lines: ['"Estação, aqui é o resgate. Se houver mudança de posição, fale agora."', 'N|Há. Anote.', 'Você lê os números da Ponta. A sua voz não treme, e isso surpreende você.', '"Um pouso só, estação. Confirma?"', 'N|Confirmo.'] },
  tx_decide: { spot: 'mesa', label: 'Contar tudo e deixar Inês decidir', lines: ['"Estação, aqui é o resgate. Se houver mudança de posição, fale agora."', 'N|Tem uma pessoa na escuta que merece responder isso mais do que eu.', 'Você encosta o rádio portátil no microfone.', 'I|...Trinta anos do lado de cá. Nunca tinham me passado a ligação.'] },
  atravessar: { spot: 'canal', label: 'Atravessar a passarela', late: 'O mar já levou a passarela.', lines: ['A espuma passa por cima das tábuas. A corda canta, mas o nó não cede.', 'Atrás de você, a primeira tábua se solta. Você não olha.', 'I|Isso é passo ou é onda?', 'N|É passo.'] },
}
export const TAPE = ['F|Se você está ouvindo isto, você esqueceu de novo.', 'F|Apaga a lanterna. Não liga o gerador. Espera aqui até amanhecer, que vêm buscar você.', 'F|E não acredita na Inês. Ela já me machucou.']
// O que você pode deixar gravado para a próxima noite.
export const MY_TAPES = {
  verdade: { label: '"Você fez uma coisa ruim. Escuta a Inês."', lines: ['F|Você fez uma coisa ruim. Eu não vou dizer qual, porque você não ia acreditar.', 'F|Escuta a Inês. Ela não mente. Ela muda de assunto.'] },
  mentira: { label: '"Você não tem culpa de nada."', lines: ['F|Você não tem culpa de nada. Repete comigo.', 'F|Não faz perguntas. Quem pergunta aqui se arrepende.'] },
  piada: { label: '"Traga sapatos."', lines: ['F|Traga sapatos. Sério. É a única coisa que eu mudaria.', 'F|Ah, e não coma as frutinhas. Ou coma. Eles são ótimos juristas.'] },
  nada: { label: 'Não gravar nada', lines: ['F|(chiado)', 'F|(alguém respira, pensa em dizer alguma coisa, e desliga)'] },
}
// comic: tom cômico. record: Noa ainda pode gravar uma fita.
export const ENDING_TEXT = {
  'O Único Sobrevivente': { lines: ['O helicóptero pousa no pátio. Um cobertor, uma mão no seu ombro, café.', '"Você teve muita sorte", diz o piloto. "Não sobrou mais ninguém."', 'Ele olha para o seu peito. "Quem é 23C?"', 'Lá embaixo, na praia, um rádio que você não atendeu continua chamando.'], record: 1 },
  'Tem Mais Alguém?': { lines: ['O piloto grita por cima do motor: "Tem mais alguém?"', 'Você faz que não com a cabeça. É mais fácil do que dizer.', 'I|Noa? Estou vendo as luzes. Eles estão indo para o lado errado.', 'I|...Ah.', 'I|Tudo bem. Fica na linha até sair do alcance?', 'Você fica. É longe. Amanhã você não vai se lembrar. Alguém vai.'], record: 1 },
  'O Presente': { lines: ['I|Resgate, aqui é a Inês. A posição é a da estação. Pode ir direto.', 'N|Não. Inês, não.', 'I|Você tem um sangramento atrás dos olhos, Noa. Eu conheço. Não passa da semana. A minha perna espera mais do que a sua cabeça.', 'I|Você ia dar a minha. Eu ouvi você respirar antes. Já me serve.', 'O helicóptero desce. Entrar é a coisa mais difícil que você faz na ilha.', 'Você entra. Diz o nome dela ao piloto, e de novo, e de novo, até alguém anotar.'], record: 1 },
  'O Troco': { lines: ['I|Você está me passando a decisão ou a culpa?', 'Você demora para responder, e ela entende a demora.', 'I|Resgate, a posição é a da Ponta. "É só por garantia. Ela é forte, ela aguenta."', 'São palavras suas. Da nona noite. Ela decorou.', 'I|Desculpa, Noa. Eu também queria ser melhor do que isso.', 'As luzes passam por cima da estação sem diminuir.'], record: 1 },
  'A Posição Dela': { lines: ['As luzes passam por cima de você e descem na Ponta.', 'I|Eles estão aqui. Noa, eles estão... Por que eles estão aqui?', 'N|Porque era o combinado.', 'Ela não fala por um tempo. Quando fala, é outra voz: a dos trinta anos de noite.', 'I|Escuta bem. Fica na linha. Não dorme. Eu vou buscar um barco, um padre, o exército.', 'I|Vai dar tudo certo.', 'Ela nunca promete nada. Você acredita.'], record: 1 },
  'Um Ponto, Dois Nomes': { lines: ['Um ponto, um pouso. Ninguém disse que só podia haver uma pessoa nele.', 'O piloto olha para uma pedra do tamanho de uma sala e vê duas pessoas segurando a mesma alça.', 'Nenhuma solta.', '...', 'Um quarto branco. Você não sabe que dia é. Uma mulher com a perna engessada está sentada ao lado da sua cama, cantarolando cinco notas.', 'N|Desculpa. A gente se conhece?', 'I|Ainda não. Prazer. Inês. Poltrona 23C.', 'Ela abre um caderno. "Dia 1", ela lê. E você ri nas partes certas.'] },
  'Fumaça': { lines: ['Um motor de popa. Um pescador viu a fogueira e veio reclamar que ali é proibido.', 'Ele cobre você com uma lona que cheira a isca. É o melhor cheiro do mundo.', '"Tinha um rádio chiando ali para o lado da Ponta", ele diz. "Deve ser o vento."', 'Você concorda. Deve ser.', 'Só quando a ilha some você percebe que o vento sabia o seu nome.'], record: 1 },
  'Tarde Demais': { lines: ['O barco vem pela fumaça. Você nem espera encostar: "Tem uma mulher na Ponta."', 'O pescador olha a maré e tira o boné. "Com essa água, não encosto. Ninguém encosta."', 'Ele desliga o motor, para você conseguir ouvir.', 'I|Está uma manhã bonita aí?', 'N|Está.', 'I|Então me conta. Devagar.', 'Você conta. A nuvem, a cor, os pássaros. Conta por onze minutos.'], record: 1 },
  'Doze Riscos': { lines: ['Seis da manhã. O motor chega, dá uma volta, espera uma voz no rádio.', 'Ninguém responde. O motor vai embora.', 'Você pega uma pedra e faz mais um risco. Doze.', 'A mão sabe exatamente onde fica o próximo.'], record: 1 },
  'O Obediente': { lines: ['Você apaga a lanterna. Você não toca no gerador. Você espera sentado, com as mãos no colo.', 'O helicóptero chama três vezes pelo rádio que você não ligou. Depois, não chama mais.', 'A fita, que ninguém rebobinou, chega ao fim do outro lado:', 'F|Muito bem.', 'E mais nada.'], record: 1 },
  'Na Linha': { lines: ['O dia nasce devagar. O helicóptero passa longe, sem saber de ninguém.', 'I|Dava tempo de tentar sair, sabia?', 'N|Eu sabia.', 'I|Aquele rapaz... eu sempre quis saber se fez diferença. Eu estar ali.', 'N|Fez.', 'A água chega à pedra dela. Você continua falando. Nos últimos minutos, só você fala.', 'Você fica na linha.'], record: 1 },
  'A Nado': { lines: ['Ela é menor do que a voz.', 'I|Você veio sem avisar o resgate, sem barco e sem plano.', 'N|Eu trouxe o seu colete.', 'Ela ri até doer a perna.', 'O helicóptero procura uma voz no rádio e não encontra. A água sobe. Vocês repartem a pedra mais alta.', 'I|Da outra vez fui eu que puxei você. Agora estamos quites. Que raiva.', 'I|Olha. Dá para ver a lua. Fininha.'] },
  'Folha em Branco': { lines: ['As provas viraram cinza. A fita está na mesa, com o bilhete: OUÇA ANTES DE FALAR COM ELA.', 'Você ensaia o rosto de quem não sabe de nada. Não vai precisar por muito tempo.', 'O apito começa.', 'Você acorda com sal na boca.', 'Há uma fogueira na praia. Alguém chama o seu nome.', 'Alguém esteve aqui antes de você.'] },
  'Sua Queda É Muito Importante para Nós': { comic: 1, lines: ['Música de espera. É uma versão de flauta de alguma coisa que já era ruim.', '"Você é o próximo da fila." Quarenta minutos. "Você é o próximo da fila."', 'O helicóptero chama no outro rádio. Você faz sinal para ele esperar. Você é o próximo da fila.', '"Bom dia, Wellington falando. Verifiquei aqui, e o seu voo consta como pousado."', 'N|Ele está no mar.', '"Isso. Pousado. Posso ajudar em algo mais?"', '"De zero a dez, quanto você recomendaria este acidente a um amigo?"', 'Você dá sete. O serviço de bordo foi bom.'], record: 1 },
  'O Tribunal dos Caranguejos': { comic: 1, lines: ['Doze caranguejos entram de lado. Todos se levantam, o que não muda muito a altura.', '"O réu nega ter puxado a alça?", pergunta o promotor. Ele é excelente.', 'A defesa pede para se aproximar. Leva vinte minutos, porque só anda de lado.', 'A testemunha é uma gaivota. "Eu vi tudo", ela diz. "Foram onze dias. Dá a posição, grava a fita, esconde a peça. Eu estava bem ali."', 'Silêncio no tribunal. É a verdade completa, e você decide que é efeito da fruta.', '"Culpado", diz o juiz, "mas simpático." Pena: voltar para a praia.'], record: 1 },
  'Mantenha o Cinto Afivelado': { comic: 1, lines: ['"Em caso de pouso na água", diz a gravação, "o assento é flutuante."', 'O assento não é flutuante.', 'A água chega à mesinha. Você a trava na posição vertical, como pedem.', '"Agradecemos a preferência. Sabemos que você tem outras opções."', 'Você olha para a praia. Tinha mesmo.'] },
  'Comitê de Mim': { comic: 1, lines: ['Bilhete 41: "Proponho votarmos." Bilhete 42: "Quem é a mesa?" Bilhete 43: "Eu."', 'Bilhete 58, em outra cor: "Questão de ordem: o Noa das três e meia não foi ouvido."', 'O helicóptero chama no rádio. Bilhete 60: "Peço que o barulho lá fora conste em ata."', 'A votação dá empate. Você se abstém, em protesto contra si.', 'Fica marcada uma nova reunião. Ninguém vai se lembrar dela.'], record: 1 },
  'Onze Dias, o Best-Seller': { comic: 1, lines: ['O piloto pergunta se há mais alguém. Você abre o livro que trouxe do avião. Página um: "O protagonista não olha para trás."', 'Um ano depois: um palco, um microfone de cabeça, duas mil pessoas de pé.', '"A ilha não aconteceu COM você. Aconteceu PARA você!" Aplausos. Há um plano parcelado.', 'No fundo, alguém levanta a mão. "E a pessoa da 23C?"', 'Você sorre. Você não se lembra, mas o seu advogado, sim.', '"Ótima pergunta. Ela é respondida no curso avançado."'], record: 1 },
  'Proprietário': { comic: 1, lines: ['O helicóptero passa. Você acena, educadamente, como quem dispensa um vendedor.', 'Dia 20: uma varanda. Dia 31: uma discussão com um macaco sobre a cerca.', 'Dia 40: botas na areia. "Resgate! Tem alguém aí?"', 'N|Os pés.', '"O quê?"', 'N|Limpa os pés.', 'Na trilha para a Ponta você pôs uma placa, "não perturbe". Você nunca explicou qual dos dois lados ela protegia.'], record: 1 },
}
export const DEATHS = {
  frio: { title: 'Frio', lines: ['Primeiro as mãos param de obedecer. Depois, param de doer.', 'Você senta só um pouco.'], lesson: 'Antes das três, é preciso fogo ou teto.' },
  afogar: { title: 'Afogamento', lines: ['A corrente do canal não puxa para baixo. Puxa para longe.', 'As luzes da ilha ficam pequenas com muita calma.'], lesson: 'A maré sobe a noite toda. Para o mar, só cedo.' },
  queda: { title: 'Queda na mata', lines: ['O barulho de água não vinha da frente. Vinha de baixo.', 'A fita mandou apagar a lanterna. Você apagou.'], lesson: 'A fita não quer o seu bem.' },
  gas: { title: 'Gás do gerador', lines: ['A chama do lampião encolhe. Que sono bom.', 'O motor continua, muito tempo depois de você.'], lesson: 'Motor ligado pede porta aberta.' },
  raio: { title: 'Raio', lines: ['Os pelos do seu braço se levantam antes de você entender por quê.', 'Por um instante, a ilha inteira fica branca.'], lesson: 'Se o trovão vem logo depois do clarão, fique longe da antena.' },
  choque: { title: 'Choque', lines: ['Uma mão no painel, os dois pés na água.', 'A estação pisca. Você também.'], lesson: 'Piso molhado e energia ligada: antes, corte a chave geral.' },
  no: { title: 'O nó errado', lines: ['A corda range no primeiro passo. No terceiro, não range mais.', 'O nó abriu como se nunca tivesse existido.'], lesson: 'Na mata há um nó que não cede. Alguém já o ensinou às suas mãos.' },
  beira: { title: 'O zumbido na beira', lines: ['O apito cresce. Você sabe que vai esquecer.', 'Esquece também onde estava pisando.'], lesson: 'Quando o ouvido apitar, saia de perto do penhasco.' },
}
export const AFTER_DEATH = ['I|Noa?', 'I|...Noa, responde.', 'Ela espera. Depois chama de novo.']
export const RING = {
  start: 'Um apito fino cresce no ouvido. Você vai esquecer. O que quer deixar para si?',
  options: { riscar: ['Riscar a parede ou a pedra mais perto', 'Há um risco fresco na sua frente e uma pedra na sua mão. Você ainda está no meio do risco.'], lanterna: ['Deixar a lanterna acesa', 'A lanterna está acesa, apontada para você. Alguém queria que você se encontrasse.'], deitar: ['Deitar e não mexer em nada', 'Você está de pé. Você tinha deitado.'] },
  second: ['Quando você volta, está em outro lugar. De joelhos, entre raízes.', 'Suas mãos estão cheias de terra.'],
}
export const KNOWN_SONG = ['I|Espera. Você está assobiando... Como você sabe dessa música? Eu ainda não te cantei hoje.', 'I|Está voltando, não está? Não corre. Deixa vir.']
export const FACTS = {
  cancao: 'A canção de Inês: sol, mi, lá, sol, dó.', onze: 'A ligação durou onze minutos.', esconderijo: 'A peça do gerador está entre as raízes, atrás da estação.',
  segredo: 'Na nona noite, dei a minha posição no lugar da dela.', no: 'O nó que não cede: duas voltas e a ponta por dentro.', letra: 'A voz na fita é a minha.',
}
export const LOOK = {
  lampiao: ['Um lampião pendurado numa corda. O vento o faz andar entre as árvores, como alguém.', 'Está na altura exata dos seus olhos.'],
  mala: ['Uma mala com o nome de Inês. O cadeado tem marcas de quem tentou abrir e desistiu.'],
  cama: ['Dois cobertores. Um deles, dobrado no chão ao lado, como quem fica de vigia.'],
  cadeira: ['A cadeira de rodas tem lama fresca. Ela já andou para fora e voltou vazia.'],
  buraco: ['O chão some. Lá embaixo corre água. Com a luz acesa, você dá a volta.'],
}
// O que você percebe quando não há nada a fazer num lugar, ou ainda não dá.
export const SPOTS = {
  fogo: { label: 'Olhar a fogueira', look: s => s.f.has('fogo') ? ['O fogo segura. Onze riscos na pedra. Nenhum é seu, que você se lembre.'] : ['Cinza molhada. Ainda morna no meio. Alguém esteve aqui esta noite.'] },
  radio: { label: 'Olhar o rádio', look: () => ['O rádio secou perto do fogo. Alguém cuidou para que ele secasse.'] },
  mala: { label: 'Olhar a mala', look: () => LOOK.mala }, lampiao: { label: 'Olhar o lampião', look: () => LOOK.lampiao }, cadeira: { label: 'Olhar a cadeira de rodas', look: () => LOOK.cadeira },
  armadilha: { label: 'Olhar a clareira', look: () => ['Um laço vazio e um tronco oco. Você já tirou daqui o que havia.'] },
  cauda: { label: 'Olhar a cauda do avião', look: s => s.t > 20 ? ['A maré já entrou na cabine. Nadar aí dentro, no escuro, não.'] : ['A cauda range a cada onda.'] },
  canal: { label: 'Olhar o canal', look: s => s.f.has('ponte') ? ['A passarela aguenta. Se você for agora, ninguém fala com o piloto.'] : !s.f.has('forca') ? ['Estacas de uma passarela antiga. Do outro lado, uma luz pequena.', 'Suas pernas tremem. Faz quanto tempo que você não come?'] : !s.f.has('corda') ? ['As estacas estão firmes e as tábuas estão aqui, empilhadas. Falta corda. Do outro lado, uma luz pequena.'] : ['Do outro lado, uma luz pequena. Ela se mexe quando o rádio chia.'] },
  antena: { label: 'Subir na antena' }, porta: { label: 'Porta de fora' }, chave: { label: 'Chave geral' }, cama: { label: 'Parar um pouco' },
  cova: { label: 'Olhar as raízes', look: () => ['Raízes grossas. A terra entre elas é mais escura do que o resto.'] },
  fita: { label: 'Ouvir a fita de novo', look: () => TAPE },
  mesa: { label: 'Olhar o rádio da estação', look: s => s.f.has('energia') ? ['O rádio está ligado e mudo. No papel colado: "Piloto chama a partir das 4h30."'] : ['O rádio da estação está morto. Falta energia. No papel colado: "4h30, última confirmação. Silêncio vale como sim."'] },
  relogio: { label: 'Olhar o relógio', look: s => s.f.has('rascunho') ? ['O relógio, aberto. Onze minutos.'] : ['O relógio parou. O ponteiro dos minutos gira com o dedo, e alguma coisa estala atrás dele.', 'Uma etiqueta, na sua letra: "quanto tempo ele ficou na linha".'] },
  painel: { label: 'Olhar o painel', look: s => s.f.has('estacao') && s.path.includes('tranca1') ? ['A gaveta está aberta. O chão embaixo dela está alagado.'] : ['Sete teclas, uma para cada nota. Uma etiqueta, na sua letra: "o que ela cantava".', 'O chão embaixo está alagado.'] },
  gravador2: { label: 'Olhar o cofre', look: () => ['Um caixote trancado, ligado a um gravador. Uma etiqueta, na sua letra: "o que ela me proibiu de dizer".'] },
  gerador: { label: 'Olhar o gerador', look: s => s.f.has('energia') ? ['O gerador trabalha. A porta aberta deixa entrar chuva e ar.'] : ['Falta a vela. Não quebrou: alguém tirou com cuidado e limpou os dedos num pano.'] },
}
export const SYS = {
  cold: ['Se você parar assim, com a roupa molhada, não levanta mais. Fogo, ou um teto.'],
  breakerOff: 'A chave geral desce. O painel apaga.', breakerOn: 'A chave geral sobe.', noPower: ['A chave geral está desligada.'],
  gasWarn: ['A sala é pequena e a porta de fora está fechada. O motor vai soltar fumaça.', 'Dá para ligar assim mesmo.'],
  shockWarn: ['O chão está alagado e o painel zumbe, agora que há energia. Há uma chave geral na sala do gerador.'],
  antennaWarn: ['Um cabo solto bate lá em cima. Com ele preso, o rádio pegaria melhor.', 'Clarão e trovão estão chegando quase juntos.'], antenna2: ['Seus cabelos estão de pé. Você desce.'],
  swimWarn: ['A água já passou da última estaca. Um galho entra na corrente e some num segundo.'],
  darkPit: LOOK.buraco, wait: t => `Você espera. ${t}.`, bridge: ['Se você for agora, ninguém fala com o piloto.'],
  landing: ['O helicóptero só chega às 5h50. A passarela ainda está lá, por pouco tempo.', 'I|Que barulho é esse? Noa, onde você está indo?'],
  lamp: 'A lanterna acende.', deep: ['A corrente puxa os seus joelhos. Mais um passo e ela decide por você.'], myTape: 'A fita não para no clique. Há outra gravação, por cima:',
  songHint: 'Cinco notas. O que ela cantava?', clockHint: 'Quantos minutos ele ficou na linha?', phraseHint: 'O cofre espera. O que ela pediu para você nunca dizer?', knotHint: 'A corda vai segurar o seu peso sobre o canal. Que nó?', wrong: { song: 'Nada. A gaveta não se mexe.', clock: 'Um estalo seco. Nada abre.', phrase: 'O gravador chia e rebobina. Não era isso.' },
}
export const PHRASES = ['Fica na linha.', 'Vai dar tudo certo.', 'A culpa não foi sua.', 'Eu volto para buscar você.'], RIGHT_PHRASE = 1
export const KNOTS = ['Uma volta e um laço por cima', 'Duas voltas e a ponta por dentro', 'Três voltas e a ponta por fora'], RIGHT_KNOT = 1
export const goal = s => { const f = x => s.f.has(x)
  if (!s.path.length) return 'Descubra onde você está.'
  if (f('dela')) return f('ponte') && f('confessou') ? 'Atravesse a passarela antes das 5h20.' : 'Espere o amanhecer.'
  if (f('energia')) return s.t < 170 ? 'O piloto chama às 4h30. Decida o que vai dizer.' : 'O piloto está na escuta. Decida.'
  if (f('peca')) return 'Leve a peça ao gerador.'
  if (f('estacao')) return f('ines1') ? 'Descubra quem está mentindo. Falta uma peça no gerador.' : 'O gerador está sem uma peça. Alguém ainda chama na praia.'
  if (!f('calor')) return 'Você está com frio. Ache fogo ou teto antes das 3h.'
  return 'Saia da ilha antes do amanhecer. Há uma estação depois da mata.' }
// Inês puxa assunto. Cada fala, uma vez por noite, quando a condição vale.
export const CHATTER = [
  [s => s.f.has('estacao') && !s.path.includes('ines2'), ['I|Você ouviu a fita, não ouviu? Sua respiração mudou.', 'I|Não vou me defender. Me pergunta o que quiser. Eu só respondo o que você perguntar.']],
  [s => !s.f.has('estacao') && !s.f.has('calor') && s.t > 30, ['I|Está batendo o dente no microfone, Noa. Tem brasa na praia e tem teto na estação. Escolhe um.']],
  [s => !s.f.has('estacao') && s.f.has('calor'), ['I|A estação fica depois da mata. Vai com a luz acesa. A mata tem um buraco que não avisa.']],
  [s => s.f.has('estacao') && !s.f.has('peca') && s.t < 120, ['I|O gerador? Falta uma peça. Não fui eu. Eu não chego aí nem com três pernas.', 'I|Quando a gente não lembra, às vezes o corpo lembra. Espera o ouvido apitar.']],
  [s => s.f.has('registro') && !s.f.has('confessou'), ['I|Que silêncio foi esse? Achou alguma coisa?', 'I|Pode contar no seu tempo. Só não conta tarde.']],
  [s => s.f.has('energia'), ['I|Olha só. Tem luz na estação. Daqui parece Natal.', 'I|O piloto só pousa uma vez, Noa. Você já sabe disso. Só não lembra que sabe.']],
  [s => s.f.has('comida'), ['I|Você comeu. Está com a voz mais redonda. Fico contente. Mesmo.']],
  [() => true, ['I|Estou aqui.', 'I|Pergunta o que você quer mesmo perguntar.']],
]
