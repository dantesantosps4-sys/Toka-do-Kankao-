// Taxonomia de categorias e regras de classificação automática.
// A planilha da loja NÃO traz categoria: a classificação é inferida da descrição
// (e do NCM como apoio) e pode ser corrigida produto a produto no painel.
export const CATEGORIES = [
  { slug: 'tintas', name: 'Tintas e Acessórios', icon: 'paint', color: '#2A2AFF' },
  { slug: 'pisos-revestimentos', name: 'Pisos e Revestimentos', icon: 'tile', color: '#8A6D3B' },
  { slug: 'material-eletrico', name: 'Material Elétrico', icon: 'bolt', color: '#E8B800' },
  { slug: 'iluminacao', name: 'Iluminação', icon: 'bulb', color: '#F2C200' },
  { slug: 'material-hidraulico', name: 'Material Hidráulico', icon: 'pipe', color: '#1E88E5' },
  { slug: 'banheiro', name: 'Banheiro e Acessórios', icon: 'bath', color: '#26A69A' },
  { slug: 'cozinha', name: 'Cozinha e Lavanderia', icon: 'sink', color: '#5C6BC0' },
  { slug: 'ferramentas', name: 'Ferramentas', icon: 'tool', color: '#D91E1E' },
  { slug: 'ferragens', name: 'Ferragens e Fixação', icon: 'bolt-nut', color: '#546E7A' },
  { slug: 'portas-janelas', name: 'Portas, Janelas e Fechaduras', icon: 'door', color: '#6D4C41' },
  { slug: 'basico-construcao', name: 'Material Básico de Construção', icon: 'brick', color: '#C0562B' },
  { slug: 'madeiras', name: 'Madeiras e Estruturas', icon: 'wood', color: '#8D6E63' },
  { slug: 'epi', name: 'EPI e Segurança', icon: 'helmet', color: '#EF6C00' },
  { slug: 'jardinagem', name: 'Jardinagem e Áreas Externas', icon: 'leaf', color: '#43A047' },
  { slug: 'casa-utilidades', name: 'Casa e Utilidades', icon: 'home', color: '#7E57C2' },
  { slug: 'maquinas-motores', name: 'Máquinas, Motores e Peças', icon: 'gear', color: '#37474F' },
  { slug: 'outros', name: 'Outros Produtos', icon: 'box', color: '#78909C' },
  // Itens que não puderam ser classificados com segurança: ficam FORA da vitrine pública até revisão no painel.
  { slug: 'revisao-pendente', name: 'Revisão pendente', icon: 'box', color: '#B26A00', hidden: true },
];

// [categoria, subcategoria, regex sobre a descrição normalizada (maiúsculas, sem acento)]
// A primeira regra que casar vence — a ordem importa.
const R = (cat, sub, re) => [cat, sub, new RegExp(re)];
export const RULES = [
  // ── Correções de classificação (precedem tudo): itens que o prefixo do nome confundia ──
  // Sem identificação segura → revisão pendente (nunca inventar categoria)
  R('revisao-pendente','A classificar','^(PEDRA P/ FILTRO|PEDRA BRUTA|PASTILHA AGROAZUL|KIT AMOSTRA|KIT DISPLAY|EXP\\.ARAMADO|TESTE |SUP MOLA|TECLA P/|PLASTILON|CARABINA|CHUMDINHO|BOLSA P/ TRANSPORTE|BONE |CAMISA|CAMISETA|ECOBAG|KIT MANUTENCAO|KIT MOTOR|CUBO SINCRONIZADOR|KIT ROLETE|CARRETEL|BALCAO|KIT 4 MARCADORES|HASTE TELESCOPICA|SADIA|CARREGADOR)'),
  R('portas-janelas','Janelas','^(VITRO |VIDRO )'),
  R('basico-construcao','Drywall e Forros','^(CANTONEIRA METALICA .*DRYWALL|PENDURAL|TABICA|CANTONEIRA .*DRY)'),
  R('basico-construcao','Ferros e Metais','^CANTONEIRA (ALUMINIO|METALICA|DE (ACO|FERRO|ALUMINIO)|ABAS)'),
  R('basico-construcao','Cimentos e Argamassas','^(ARGAMASSA|REJUNTE|SUPERCAL|PLASTIMIX)'),
  R('basico-construcao','Impermeabilizantes e Químicos','^(DENVERFRIO|NEUTROL|PRIME ECO|BARRILHA|ARLA 32|ATIVADOR (PARA|P/) COLA)'),
  R('ferramentas','Ferramentas de Construção','^(ESPACADOR|CUNHA P/|NIVELADOR|PEDRA (DE AFIACAO|P/ AFIAR)|REGUA|DESENTUPIDOR|KIT P/ CARRINHO|BOLSA P/ FERRAMENTAS|ESTOGO)'),
  R('ferramentas','Brocas e Discos','^JOGO DE FRESAS'),
  R('ferramentas','Elétricas e Soldagem','^(MOTOESMERIL|LANCA CHAMAS)'),
  R('material-eletrico','Quadros e Caixas','^(CAIXA PASSAGEM|KIT PORTEIRO)'),
  R('material-eletrico','Eletrodutos e Conduletes','^COND\\.? ?ALU'),
  R('material-eletrico','Outros elétricos','^(VENTILADOR|CARREGADOR PORTATIL)'),
  R('iluminacao','Luminárias e Refletores','^PONTO DE LUZ'),
  R('madeiras','Caibros, Ripas e Vigas','^(ABIURANA|GUAJARA|SERINGARANA|BRABO T:|PONTALETE|APROVEITAMENTO DE MADEIRA|1009BC)'),
  R('tintas','Tintas','^BATIDA DE PEDRA'),
  R('banheiro','Louças e Assentos','^LAVABO'),
  R('casa-utilidades','Limpeza','^(ALCOOL|DESINFETANTE|DET |DETERG|LIMPADOR|MATA CUPIM|PAPEL HIG|CERA |ESTOPA|HASTES FLEX)'),
  R('casa-utilidades','Organização e Utilidades','^(ALMOTOLIA|BANQUETA|KIT SUPORTE P/ VARAO)'),
  // Peças hidráulicas/elétricas que o prefixo confundia com EPI, ferragem etc.
  R('material-eletrico','Eletrodutos e Conduletes','^LUVA (ROSCAVEL|DE PRESSAO|SOLDAVEL) P/ (ELETRODUTO|CONDULETE)|^LUVA P/ CANALETA'),
  R('material-hidraulico','Conexões','^LUVA (DE REDUCAO|ROSCAVEL|SOLDAVEL|DE CORRER|LR|ESGOTO|FERRO|DE UNIAO)'),
  R('material-eletrico','Interruptores e Tomadas','^(PINO (TEE|MACHO|FEMEA|TELEFONICO|POLARIZADO)|BOLACHA P/ TOMADA)'),
  R('material-hidraulico','Registros e Válvulas','^(PINO VEDANTE|GATILHO P/ DUCHA)'),
  R('portas-janelas','Dobradiças e Ferragens de Porta','^PINO P/ PORTA'),
  R('ferragens','Parafusos e Pregos','^(BUCHA (C/|S/|P/ GESSO|ZAMAC|NYLON)|FIXA FIO)'),
  R('material-hidraulico','Mangueiras','^(CONECTOR (P/ (MANGUEIRA|MAGUEIRA|TORNEIRA|ENGATE)|RAPIDO)|PROLONGADOR HIDRAULICO|JOGO ESGUICHO)'),
  R('tintas','Rolos, Pincéis e Acessórios','^PROLONGADOR P/ ROLO'),
  R('material-eletrico','Outros elétricos','^(CAPACITOR|COLAR DE TOMADA)'),
  R('casa-utilidades','Organização e Utilidades','^(PLACA (DE )?SINALIZACAO|ESPELHO (HAVANA|AZALEIA|BROMELIA|FLAMBOIA|GIRASSOL|IPE|JASMIM|MARGARIDA|ORQUIDEA|TULIPA|COPENHAGUE|COLORADO|ALUMINIO|HORTENCIA|MINI ROMANTIQUE|REDONDO DECORATIVO)|CAIXA PLASTICA CAPACIDADE|NICHO PLASTICO)'),
  R('basico-construcao','Drywall e Forros','^(PLACA DE GESSO|CANTO (INTERNO|EXTERNO) EM PVC)'),
  R('basico-construcao','Ferros e Metais','^(COLUNA PRONTA|SAIDA LATERAL P/ PERFILADO)'),
  R('material-eletrico','Eletrodutos e Conduletes','^ELETROCALHA'),
  R('maquinas-motores','Motores e Peças','^ESCOVA (DE )?CARVAO'),
  R('ferramentas','Ferramentas de Construção','^(ESCOVA DE ACO|ESCOVA CURTA NYLON|FORMAO|FACAO|CLIPE NIVELADOR|CAVADEIRA|BANDEJA P/ MASSA|MACARICO|CARTUCHO|BROXA)'),
  R('ferramentas','Chaves e Alicates','^SOQUETE CANHAO'),
  R('ferramentas','Brocas e Discos','^(SUPORTE P/ SERRA COPO|KIT ACESSORIOS P/ FURADEIRA)'),
  R('ferramentas','Elétricas e Soldagem','^CORRENTE P/ MOTOSERRA'),
  R('ferramentas','Ferramentas de Construção','^(PNEU P/ CARRINHO|CAMARA AR CARRINHO|RODA (FERRO|ALUMINIO))'),
  R('madeiras','Caibros, Ripas e Vigas','^LINHA \\(\\d'),
  R('material-eletrico','Quadros e Caixas','^(CAIXA (PLASTICA (RETANGULAR|QUADRADA|OCTOGONAL|P/ LAGE|P/ LAJE)|SOBREPOR)|BASE P/ RELE|CENTRO DISTRIBUICAO)'),
  R('cozinha','Pias e Cubas','^TANQUE (FIBRA|INOX|MARM|DE LOUCA|PLASTICO)'),
  R('cozinha','Utensílios','^REGULADOR (DE )?GAS'),
  R('banheiro','Duchas e Chuveiros','^(CHUVEIRO|CACHORRO FIBRA)'),
  R('banheiro','Louças e Assentos','^(BOTAO ACIONADOR|ESPUDE|PURIFICADOR)'),
  R('jardinagem','Piscina','^(CLORADOR|CLORO)'),
  R('epi','Proteção','^(JOELHEIRA|PROTETOR AUDITIVO)'),
  R('portas-janelas','Janelas','^EPS P/'),
  R('ferragens','Fixadores','^(PRESILIA|ESTICADOR MALEAVEL)'),
  R('material-hidraulico','Caixas D\'água e Reservatórios','^TAMPA PE '),
  R('banheiro','Louças e Assentos','^REPARO P/ MECANISMO'),
  R('banheiro','Acessórios','^ROLETE PLASTICO P/ PAPELEIRA'),
  R('banheiro','Louças e Assentos','^BOLSA VEDACAO'),
  R('material-eletrico','Quadros e Caixas','^CONJUNTO ASTOP'),
  R('portas-janelas','Acessórios de Porta e Janela','^PARA-PORTA'),

  // Sobrescritas específicas (antes das regras gerais)
  R('jardinagem','Piscina','(PISCINA|ALGICIDA|CLARIFICANTE|MENOSCLORO|LIMPA BORDA|KIT TESTE|SULFATO DE ALUMINIO|ALCALINIDADE|DIMINUIDOR DE PH|SODA CAUSTICA)'),
  R('jardinagem','Áreas Externas','^(BEBEDOURO ANIMAL|TRITURADOR|MOINHO|MACACAO APICULTURA|FUMIGADOR|PLUVIOMETRO|RAQUETE|CHUMBINHO)'),
  R('banheiro','Louças e Assentos','^(CAIXA P/ ACOPLAR|CONJUNTO FIXACAO P/ MICTORIO|KIT P/ BANHEIRO)'),
  R('material-eletrico','Outros elétricos','^(CAMERA|FONTE|PENTE DE LIGACAO|TIME DIGITAL|KIT DE BARRAMENTO|SELO MECANICO)'),
  R('cozinha','Utensílios','^(FOGAO|FOGAREIRO|MACARICO|CARTUCHO GAS|JOGO DE TAMPAS)'),
  R('basico-construcao','Telhas e Coberturas','^(BOCAL P/ CALHA|CABECEIRA P/ CALHA|KIT FIXACAO/VEDACAO TELHA)'),
  R('basico-construcao','Ferros e Metais','^(CONCERTINA|MALHA|GRADIL|TACHA)'),
  R('basico-construcao','Impermeabilizantes e Químicos','^(SIKA|IGOL|MACTRA|SECANTE|GRAXA|OLEO|VASELINA|LIMPA |QUEROSENE|SOLUCAO|PASTA P/ SOLDA|VALTERRANO|JIMO)'),
  R('ferramentas','Ferramentas de Construção','^(PENEIRA|PALHA DE ACO|MANDRIL|MACACO|GIZ|PAQUIMETRO|TALHA|CINTA|KIT CINTA|LAPIS|RODEL|GRAMPEADOR|CANIVETE|TUPIA|VULCANIZADORA|SOPRADOR|LENTE MASCARA|BOLSA CINTO|CAIXA P/ FERRAMENTAS|ELEMENTO FILTRANTE|PISTON|FLANELA|SINSAL)'),
  R('casa-utilidades','Organização e Utilidades','^(CAIXA (CORREIOS|P/ CARTA)|KIT VARAO|MINI VARAL|FLANELA)'),
  R('material-eletrico','Quadros e Caixas','^(CAIXA (MEDIDOR|METAL|MULTIPLA|INTERRUPTOR|DE PASSAGEM|EXT)|CENTRO (DE )?DISTRIBUICAO|TAMPA EXT|CLEATS|HASTE ATERRAMENTO|BASE P/ RELE|PORTEIRO|INTERFONE|MULTIMETRO|CONTROLE P/ VENTILADOR|OLHAU P/ TELEFONE|MINI POSTE|BRACO P/ LUMINARIA|FECHO P/ FITA ACO)'),
  R('portas-janelas','Acessórios de Porta e Janela','^(FORRA P/|BATEDOR P/|FECHO P/ PORTA|KIT P/ PORTA|ROLETE P/ PORTAO|OLHO MAGICO|LATERAL MADEIRA VENEZIANA|CONJUNTO (DE )?(FECHO|PORTA))'),
  R('ferramentas','Ferramentas de Construção','^(CHIBANCA|PONTA DE LANCA|PLANTADEIRA|CACAMBA|CHASSI|CAMARA AR|PNEU P/ CARRINHO|ALAVANCA|REBITADOR|TARRAXA|SEGUETA|GARRA|MALA STANDARD|ESPONJA P/ REBOCO|CRAVO|PONTEIRO|JOGO DE FACAS|ESCALA|FILETE)'),
  R('maquinas-motores','Bombas e Motores','^(CANECA BOMBA|MOTOBOMBA|PRESSURIZADOR|ELETROBOMBA|SOCORRO P/ CAMINHAO)'),
  R('basico-construcao','Impermeabilizantes e Químicos','^(FRIOASFALTO|TECPLUS|BIANCO|ACIDO MURIATICO|POLIEPOXI|LIQUIDO P/ BRILHO|GRAFITE EM PO|LUBRIFICANTE)'),
  R('basico-construcao','Ferros e Metais','^(REX |RGL |TRELICA|PASSAFIO|CAXILIO|CHAMINE DE ZINCO|CANTO INTERNO)'),
  R('madeiras','Compensados','^(MADEIRITE)'),
  R('banheiro','Louças e Assentos','^(CONJUNTO FIXACAO P/ (ASSENTO|CAIXA)|OBTURADOR|PURIFICADOR|BRACO P/ DUCHA)'),
  R('material-hidraulico','Ralos e Sifões','^(CAIXA PLUVIAL|ANEL DE VEDACAO|TAMPA P/ VALVULA|RALINHO|CACHIMBO|REGULADOR GAS)'),
  R('jardinagem','Áreas Externas','^(JARRO|CHURRASQUEIRA|GLOBO ESFERA)'),
  // EPI
  R('epi','Luvas','^LUVA '), R('epi','Calçados','^(BOTINA|BOTA |BOTAS |SAPATO|CALCADO|PERNEIRA)'),
  R('epi','Proteção','^(OCULOS|CAPACETE|PROTETOR (AURICULAR|FACIAL)|MASCARA|RESPIRADOR|MANGOTE|AVENTAL|COLETE|CINTO DE SEGURANCA|TALABARTE|CAPA DE CHUVA|BALACLAVA|VISEIRA|ABAFADOR)'),
  // Tintas
  R('tintas','Texturas e Massas','^(TEXTURA|MASSA (CORRIDA|ACRILICA|PVA|P/ )|GRAFIATO|SELADOR|FUNDO|FUNDO PREPARADOR)'),
  R('tintas','Vernizes e Stains','^(VERNIZ|STAIN|VERNIZ|RESINA|LACA|IMPERMEABILIZANTE|VERNIZ)'),
  R('tintas','Corantes e Pigmentos','^(CORANTE|PIGMENTO|XADREZ|ENTONADOR)'),
  R('tintas','Tintas','^(TINTA|ESMALTE|TINTA SPRAY|SPRAY|PRIMER|ZARCAO|ANTIFERRUGEM|FUNDO)'),
  R('tintas','Solventes e Diluentes','^(THINNER|AGUARRAS|SOLVENTE|DILUENTE|REMOVEDOR|THINER)'),
  R('tintas','Rolos, Pincéis e Acessórios','^(ROLO|TRINCHA|PINCEL|BANDEJA P/ PINTURA|BANDEJA DE PINTURA|CABO P/ ROLO|EXTENSOR|LONA|ESPATULA|FITA CREPE|CUBETA|MISTURADOR|COBERTURA PLASTICA|LIXA)'),
  // Pisos e revestimentos
  R('pisos-revestimentos','Pisos','^(PISO|PORCELANATO|REVESTIMENTO|LISTELO|AZULEJO|CERAMICA|RODAPE|PEITORIL|SOLEIRA|PEDRA (CASTELO|CARIRI|DECORATIVA|HIJAU|SAO TOME|FERRO|MINEIRA|PORTUGUESA|MADEIRA)|GRANITO|MARMORE)'),
  R('pisos-revestimentos','Perfis e Acabamentos','^(PERFIL (DE|P/) (ACABAMENTO|PISO)|CHAPA DE ACABAMENTO)'),
  // Iluminação (antes do elétrico)
  R('iluminacao','Lâmpadas','^(LAMPADA|FITA LED|LED |BULBO)'),
  R('iluminacao','Luminárias e Refletores','^(LUMINARIA|SPOT|PLAFON|REFLETOR|ARANDELA|PENDENTE|LUSTRE|PAINEL (LED|DE LED)|POSTE|BALIZADOR|PROJETOR|LANTERNA|LAMP )'),
  R('iluminacao','Soquetes e Acessórios','^(SOQUETE|RECEPTACULO|REATOR|DRIVER|STARTER|FOTOCELULA|SENSOR DE PRESENCA|MINUTERIA)'),
  // Elétrico
  R('material-eletrico','Interruptores e Tomadas','^(INTERRUPTOR|TOMADA|ESPELHO|PLACA|MODULO|CONJUNTO (DE )?(INTERRUPTOR|TOMADA)|PULSADOR|CAMPAINHA|CIGARRA|DIMMER|ADAPTADOR (DE )?TOMADA|PLUG|PROLONGADOR|BENJAMIM|T DE TOMADA|EXTENSAO)'),
  R('material-eletrico','Disjuntores e Quadros','^(DISJUNTOR|QUADRO|CAIXA DE (PASSAGEM|DISTRIBUICAO|LUZ|MEDICAO)|DPS|DR |INTERRUPTOR DIFERENCIAL|BARRAMENTO|CHAVE (SECCIONADORA|BOIA|FACA)|CONTATOR|RELE|FUSIVEL|BASE FUSIVEL)'),
  R('material-eletrico','Fios e Cabos','^(CABO|FIO|CORDAO|CORDOALHA|CORDA?O? PARALELO)'),
  R('material-eletrico','Eletrodutos e Conduletes','^(ELETRODUTO|CONDULETE|CURVA P/ ELETRODUTO|LUVA P/ ELETRODUTO|BUCHA P/ ELETRODUTO|ABRACADEIRA (P/ )?ELETRODUTO|ESPAGUETE|FITA ISOLANTE|CANALETA|PERFILADO)'),
  R('material-eletrico','Conectores e Terminais','^(CONECTOR|TERMINAL|EMENDA|CONECTOR DE EMENDA|ALICATE (CRIMPADOR|PRENSA))'),
  R('material-eletrico','Outros elétricos','^(TIMER|TRANSFORMADOR|ESTABILIZADOR|ANTENA|PILHA|BATERIA|TESTADOR|FITA ISOLANTE|AUTOMATICO|PROTETOR (DE )?SURTO|FILTRO DE LINHA|CHUVEIRO|RESISTENCIA)'),
  // Hidráulico
  R('material-hidraulico','Registros e Válvulas','^(REGISTRO|VALVULA|BOIA|TORNEIRA DE BOIA|FLUTUADOR|RETENCAO)'),
  R('material-hidraulico','Conexões','^(JOELHO|TEE|CURVA|LUVA (DE )?(CORRER|SOLDAVEL|ROSCAVEL|LR|DE UNIAO|DE REDUCAO|P/ )|REDUCAO|BUCHA DE REDUCAO|UNIAO|NIPEL|CAP |PLUG|ADAPTADOR|FLANGE|JUNCAO|CRUZETA|COTOVELO|TAMPAO|BUCHA|LUVA)'),
  R('material-hidraulico','Tubos e Canos','^(CANO|TUBO|CONDUTOR|DUTO|MANGUEIRA DE (ESGOTO|PVC)|PVC)'),
  R('material-hidraulico','Caixas D\'água e Reservatórios','^(CAIXA D|CAIXA DAGUA|TANQUE (D|DE) AGUA|RESERVATORIO|CISTERNA|TAMBOR|TAMBO|BOMBA|FILTRO|HIDROMETRO|CAIXA SIFONADA|CAIXA DE (GORDURA|INSPECAO|ESGOTO))'),
  R('material-hidraulico','Colas e Vedação','^(COLA|VEDA|FITA VEDA|ADESIVO PLASTICO|VEDANTE|SOLUCAO LIMPADORA|LIXA D AGUA)'),
  R('material-hidraulico','Mangueiras','^(MANGUEIRA|ENGATE|FLEXIVEL|ESPAGUETE)'),
  R('material-hidraulico','Ralos e Sifões','^(RALO|SIFAO|GRELHA|CAIXA SIFONADA|PORTA GRELHA|SIFONADA)'),
  // Banheiro
  R('banheiro','Torneiras e Misturadores','^(TORNEIRA|MISTURADOR|MONOCOMANDO|BICA)'),
  R('banheiro','Duchas e Chuveiros','^(DUCHA|CHUVEIRO|CHUVEIRO|ASPERSOR|DUCHA HIGIENICA|CANO P/ CHUVEIRO|BRACO P/ CHUVEIRO)'),
  R('banheiro','Louças e Assentos','^(VASO|ASSENTO|BACIA|LAVATORIO|CUBA|COLUNA|TAMPA P/ VASO|BIDE|MICTORIO|CAIXA ACOPLADA|CAIXA DE DESCARGA|DESCARGA|MECANISMO|VALVULA DE DESCARGA|TANQUE)'),
  R('banheiro','Acessórios','^(SABONETEIRA|PAPELEIRA|TOALHEIRO|CABIDE|PORTA (SABONETE|PAPEL|TOALHA|ESCOVA|SHAMPOO)|SABONETEIRA|BOX|ESPELHO P/ BANHEIRO|SUPORTE (P/ )?(PAPEL|SABONETE)|KIT (BANHEIRO|ACESSORIO))'),
  // Cozinha
  R('cozinha','Pias e Cubas','^(PIA|CUBA|GABINETE|BANCADA|TANQUE)'),
  R('cozinha','Utensílios','^(PANELA|FACA|COLHER|GARFO|GARRAFA|COPO|JARRA|TIGELA|ESCORREDOR|LIXEIRA|PORTA ALIMENTO|FORMA|FRIGIDEIRA|TABUA)'),
  // Portas, janelas e fechaduras
  R('portas-janelas','Portas','^(PORTA|BATENTE|GUARNICAO|ALIZAR|PORTAO|KIT PORTA)'),
  R('portas-janelas','Janelas','^(JANELA|VENEZIANA|BASCULANTE|VIDRO|ESQUADRIA|GRADE)'),
  R('portas-janelas','Fechaduras e Cadeados','^(FECHADURA|CADEADO|TRINCO|CILINDRO|MAÇANETA|MACANETA|FERROLHO|TRAVA|CONTRA ?FECHADURA|CHAVE (TETRA|GORGE|SIMPLES|COPIA|CRUZ)|TRANCA|PUXADOR|TRINCO)'),
  R('portas-janelas','Dobradiças e Ferragens de Porta','^(DOBRADICA|GUIA P/ PORTAO|ROLDANA|TRILHO|RODIZIO|CORREDICA|PIVO|MOLA)'),
  // Ferramentas
  R('ferramentas','Brocas e Discos','^(BROCA|DISCO|SERRA|LAMINA|REBOLO|SERRA COPO|FRESA|LIXA (P/ )?(FERRO|MADEIRA|PAREDE)|BOINA)'),
  R('ferramentas','Chaves e Alicates','^(CHAVE|ALICATE|ARCO|SACA|TORQUES|GRIFO|ABRIDOR)'),
  R('ferramentas','Ferramentas de Construção','^(DESEMPENADEIRA|COLHER (DE )?PEDREIRO|PA |ENXADA|ENXADAO|PICARETA|MARRETA|MARTELO|TALHADEIRA|PONTEIRA|NIVEL|TRENA|PRUMO|ESQUADRO|CARRINHO|BETONEIRA|VASSOURA|ESPATULA|FERRAMENTA|ESCADA|ANDAIME|BALDE|CERRA|SERROTE|FOICE|MACHADO|FACAO|PA DE|LINHA|CORDA|ESTILETE|FORMÃO|FORMAO|PLAINA|LIMA|RASPADOR|COLHER)'),
  R('ferramentas','Elétricas e Soldagem','^(FURADEIRA|PARAFUSADEIRA|ESMERILHADEIRA|SERRA (CIRCULAR|MARMORE|TICO)|LIXADEIRA|INVERSOR|ELETRODO|MAQUINA|SOLDA|MAQUINA|APARELHO|PISTOLA|COMPRESSOR|PULVERIZADOR|PORTA ELETRODO|MASCARA DE SOLDA|MARTELETE|PLAINA ELETRICA)'),
  // Ferragens
  R('ferragens','Parafusos e Pregos','^(PARAFUSO|PREGO|BUCHA|PORCA|ARRUELA|REBITE|GRAMPO|PINO|TIRANTE|BARRA ROSCADA|CHUMBADOR|PARABOLT|ARAME)'),
  R('ferragens','Fixadores','^(ABRACADEIRA|CANTONEIRA|SUPORTE|MAO FRANCESA|PRATELEIRA|PROTETOR|CORRENTE|CORDA|CABO DE ACO|CLIPS|GANCHO|ESPETO)'),
  R('ferragens','Fitas e Colas','^(FITA|COLA|ADESIVO|SILICONE|FIXA|MASSA EPOXI|SELANTE|ESPUMA|VEDATUDO|TRAVA ROSCA)'),
  // Básico
  R('basico-construcao','Cimentos e Argamassas','^(CIMENTO|ARGAMASSA|CAL |CAL$|GESSO|CONCRETO|ADITIVO|MASSA)'),
  R('basico-construcao','Telhas e Coberturas','^(TELHA|CUMEEIRA|CALHA|RUFO|CONDUTOR|FIBROCIMENTO|MANTA|IMPERMEABILIZ|LAJE|VIGOTA|TAVELA)'),
  R('basico-construcao','Ferros e Metais','^(FERRO|VERGALHAO|TELA|METALON|ARAME|CHAPA|BARRA|CANTONEIRA|PERFIL|TUBO (QUADRADO|REDONDO|DE ACO)|ZINCO|ALUMINIO)'),
  R('basico-construcao','Tijolos e Blocos','^(TIJOLO|BLOCO|AREIA|BRITA|PEDRA|CANALETA|ESTACA|SAPATA|LAJOTA)'),
  R('basico-construcao','Drywall e Forros','^(DRYWALL|FORRO|PAINEL|PERFIL MONTANTE|PERFIL GUIA|PLACA DE GESSO|LA DE|PVC FORRO|CANTONEIRA DRY|FITA TELADA|PARAFUSO GN)'),
  // Madeiras
  R('madeiras','Caibros, Ripas e Vigas','^(CAIBRO|BARROTE|RIPA|VIGA|TABUA|PRANCHA|SARRAFO|MADEIRA|MDF|COMPENSADO|CHAPA DE MADEIRA|PALET|ESTACA)'),
  // Jardim
  R('jardinagem','Jardinagem','^(MANGUEIRA (P/ )?(IRRIGACAO|JARDIM)|REGADOR|PULVERIZADOR|TESOURA|ROCADEIRA|CORTADOR|ANCINHO|FOICE|CERCA|PEDRA|VASO|TELA|ASPERSOR|ESGUICHO|PA |ENXADA|PODA|ADUBO)'),
  // Casa
  R('casa-utilidades','Organização e Utilidades','^(CABIDE|VARAL|BALDE|BACIA|LIXEIRA|VASSOURA|RODO|PANO|ESCOVA|SABAO|CLORO|ALGARISMO|PLACA|CAIXA (ORGANIZADORA|PLASTICA)|ARMARIO|ESTANTE|PRATELEIRA|CADEIRA|MESA|ESCADA|GARRAFA|TERMICA|CAIXA TERMICA|COLCHAO|GUARDA|LONA|CORTINA|TAPETE|ESPELHO|RELOGIO|LANTERNA|ALGARISMO)'),
  // Máquinas
  R('maquinas-motores','Motores e Peças','^(MOTOR|POLIA|CORREIA|ROLAMENTO|EIXO|ENGRENAGEM|ACOPLAMENTO|MANCAL|BOMBA|RODA|RODIZIO|BUCHA DE|CORRENTE DE TRANSMISSAO|RETENTOR|CABECOTE)'),
];

export function normalize(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
}

export const PENDING = 'revisao-pendente';

export function classify(description) {
  const d = normalize(description);
  for (const [cat, sub, re] of RULES) if (re.test(d)) return { category: cat, subcategory: sub, auto: true };
  return { category: PENDING, subcategory: 'A classificar', auto: true, unmatched: true };
}

// Apoio por NCM (4 dígitos) quando a descrição não bastar
export const NCM_FALLBACK = {
  '3208':['tintas','Tintas'],'3209':['tintas','Tintas'],'3210':['tintas','Tintas'],'3214':['tintas','Texturas e Massas'],'3212':['tintas','Corantes e Pigmentos'],
  '8536':['material-eletrico','Outros elétricos'],'8544':['material-eletrico','Fios e Cabos'],'8537':['material-eletrico','Quadros e Caixas'],'8545':['material-eletrico','Outros elétricos'],
  '8539':['iluminacao','Lâmpadas'],'9405':['iluminacao','Luminárias e Refletores'],
  '3917':['material-hidraulico','Tubos e Canos'],'8481':['material-hidraulico','Registros e Válvulas'],
  '8205':['ferramentas','Ferramentas de Construção'],'8207':['ferramentas','Brocas e Discos'],'8204':['ferramentas','Chaves e Alicates'],'8202':['ferramentas','Brocas e Discos'],'8201':['ferramentas','Ferramentas de Construção'],'8203':['ferramentas','Chaves e Alicates'],
  '7318':['ferragens','Parafusos e Pregos'],'8301':['portas-janelas','Fechaduras e Cadeados'],'8302':['portas-janelas','Dobradiças e Ferragens de Porta'],
  '6805':['ferramentas','Brocas e Discos'],'6804':['ferramentas','Brocas e Discos'],'4418':['portas-janelas','Portas'],'7610':['portas-janelas','Janelas'],'6907':['pisos-revestimentos','Pisos'],'6908':['pisos-revestimentos','Pisos'],
  '6810':['basico-construcao','Cimentos e Argamassas'],'6914':['pisos-revestimentos','Pisos'],'7308':['basico-construcao','Ferros e Metais'],
  '8424':['jardinagem','Jardinagem'],'8467':['ferramentas','Elétricas e Soldagem'],'8483':['maquinas-motores','Motores e Peças'],'4010':['maquinas-motores','Motores e Peças'],
  '7009':['casa-utilidades','Organização e Utilidades'],'9603':['ferramentas','Brocas e Discos'],'3506':['ferragens','Fitas e Colas'],'4407':['madeiras','Caibros, Ripas e Vigas'],'4403':['madeiras','Caibros, Ripas e Vigas'],'3402':['casa-utilidades','Limpeza'],'8414':['material-eletrico','Outros elétricos'],'8538':['material-eletrico','Quadros e Caixas'],'9615':['iluminacao','Luminárias e Refletores'],'7604':['basico-construcao','Ferros e Metais'],'8465':['ferramentas','Ferramentas de Construção'],'8460':['ferramentas','Elétricas e Soldagem'],'3814':['tintas','Solventes e Diluentes'],'2715':['basico-construcao','Impermeabilizantes e Químicos'],'7216':['basico-construcao','Drywall e Forros'],'7610':['portas-janelas','Janelas'],'7318':['ferragens','Parafusos e Pregos'],'7415':['ferragens','Parafusos e Pregos'],'7317':['ferragens','Parafusos e Pregos'],'3824':['basico-construcao','Cimentos e Argamassas'],'6802':['pisos-revestimentos','Pisos'],
};
// NCMs que de fato indicam piso/revestimento (cerâmica, porcelanato, pedra, laminados).
const FLOOR_NCM = new Set(['6802','6907','6908','6909','6910','6911','6912','6914','4418','4411','3918']);
const FLOOR_WORD = /^(PISO|PORCELANATO|REVESTIMENTO|LISTELO|AZULEJO|CERAMICA|RODAPE|PEITORIL|SOLEIRA|PEDRA|GRANITO|MARMORE)/;

// Classificação com conferência: nome (regras) → NCM como apoio → guarda de consistência.
// Quando não há segurança, o item vai para "revisao-pendente" (nunca é apagado nem recebe categoria inventada).
export function classifyFull(description, ncm) {
  const n4 = String(ncm || '').slice(0, 4);
  let c = classify(description);
  if (c.unmatched) {
    const f = NCM_FALLBACK[n4];
    if (f) c = { category: f[0], subcategory: f[1], auto: true, viaNcm: true };
  }
  // guarda: nada entra em Pisos e Revestimentos sem evidência de piso (NCM de cerâmica/pedra ou nome de piso)
  if (c.category === 'pisos-revestimentos' && n4 && !FLOOR_NCM.has(n4) && !/^(PISO|PORCELANATO|REVESTIMENTO|LISTELO|AZULEJO|CERAMICA|RODAPE)/.test(normalize(description))) {
    const f = NCM_FALLBACK[n4];
    c = f && f[0] !== 'pisos-revestimentos' ? { category: f[0], subcategory: f[1], auto: true, viaNcm: true } : { category: PENDING, subcategory: 'A classificar', auto: true };
  }
  return c;
}
