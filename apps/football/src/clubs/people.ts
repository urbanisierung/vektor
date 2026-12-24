/** The invented people: eighteen players of each club in squad order (keeper, the formation's slots, reserve keeper, bench), coaches and referees. */

export const NAMES: Readonly<Record<string, string>> = {
  lanterns:
    "Callum Ashgrove,Reece Pemberly,Tobias Wrenfield,Kwame Ofosuhene,Jordan Hatherley,Mikkel Brandsgaard,Ellis Marchbank,Rafael Quintela,Kieran Oakhurst,Femi Adebowale-Price,Louis Carrowmore,Harvey Stanbrook,Ruben Veldkamp,Owen Tilsley,Yanis Belkacemi,Archie Fenwright,Mateo Ibarlucea,Declan Rookwood",
  belvedere:
    "Théo Vasselin,Lucas Morvandeau,Ibrahima Sakhoré,Clément Aubrac,Enzo Delorière,Mehdi Zerrouki,Bastien Courvallet,Nuno Barrosela,Loïc Ferrandeau,Aurélien Montcassin,Sékou Diabaté-Lorne,Maxence Pruvot,Joris Kerbrat,Amadou Thiambane,Florian Estrade,Nicolò Ferrazzan,Rayan Oussedik,Gaëtan Villedieu",
  verbena:
    "Iker Valdeolmos,Álvaro Ceballero,Gonzalo Arriscado,Unai Berrocosa,Sergio Montalbar,Adrián Peñalver,Hugo Castrillejo,Thiago Lourenzal,Nicolás Almendrano,Borja Santurde,Yeray Olmedilla,Pablo Herrezuelo,Marcos Quintanar,Cédric Malanda-Roux,Rubén Escalonilla,Dario Vukasinac,Joel Carvajosa,Izan Robledillo",
  tramuntana:
    "Pol Casademunt,Arnau Vilarrasa,Oriol Puigdevall,Jordi Ferrerons,Biel Montserrat,Marc Rocafiguera,Aleix Banyeres,Lautaro Ferreyrola,Nil Cadafalch,Bruno Tavarela,Pau Escrivell,Quim Solanelles,Gerard Tarrida,Moussa Kanouté-Belle,Èric Palouzié,Matteo Grisanti,Roger Vallmitjana,Iu Capdeferro",
  isar: "Lukas Hallertau,Jonas Weidinger,Felix Brunnhuber,Niklas Stadlmeir,Tobias Ebersbacher,Maximilian Rothmoser,Emre Karabulak,Florian Achleitner,Leon Wimmersberger,Jakub Wrzosek,Kofi Antwi-Brenner,Moritz Pfaffinger,Simon Aigenberger,David Okonjo-Seidl,Julian Kranzfelder,Andrej Hrastovec,Ben Loibl,Quirin Haslbeck",
  spree:
    "Till Havemann,Malte Krusekopf,Ole Brinkwerth,Hannes Zerbst,Can Yildirmaz,Jannik Poggendorf,Kacper Lisiewicz,Nils Wuttke,Deniz Aksoylu,Paul Grunewaldt,Joshua Mbeki-Lehnert,Erik Schadow,Fiete Harmsen,Milan Dragojlovic,Arne Kletzin,Luis Ottersberg,Sami Haddouchi,Bruno Teschner",
  navigli:
    "Lorenzo Bramasco,Davide Scotteri,Alessio Mandelloni-Orsi,Federico Varesotti,Simone Carugati,Nicolas Ferreyra-Lund,Matteo Rovagnati,Riccardo Pozzolengo,Tommaso Gerosetti,Edoardo Lanzavecchia,Ousmane Sarrdieng,Gabriele Morlacchi,Andrea Soresinetti,Luka Perisanovic,Filippo Crespolini,Pietro Zanaboni,Jesper Kallström,Samuele Dossenigo",
  pigna:
    "Flavio Marcantoni,Valerio Scarpellini,Emanuele Proietti-Gallo,Manuel Terenzoni,Christian Belardinelli,Daniele Ciaffarini,Leonardo Sbardella,Iván Rodrigálvarez,Mattia Fioravanzo,Giulio Petrangeli,Chidi Anyanwu-Bello,Stefano Quattrocchi,Marco Lupinetti,Kristian Vidmaric,Jacopo Sterpetti,Romain Delvaque,Alessandro Cecconetti,Diego Bassanelli",
  grachten:
    "Daan Verhoogt,Sem Kuiperij,Bram Oosterveen,Thijs van Ammelrooy,Jurre Hazebroek,Quinten Boelhouwer,Noah Amankwaah,Lars Vriesinga,Mees Terpstoel,Sven Draaisma,Romario Pinas-Lieveld,Teun Scholtemeijer,Joep Wiersinga,Ilias El Harrak,Floris Nauwelaerts,Kasper Lindqvist-Roe,Stijn Molenkamp,Ruud Haverschmidt",
  farol:
    "Tiago Valadares,Rúben Carrapiço,Gonçalo Teixugueira,Afonso Meirelles,Duarte Sobreiral,João Pestanudo,Rodrigo Albergaria,Vasco Lameirinhas,Edson Varela-Monteiro,Martim Figueirosa,Salvador Quaresmal,Henrique Baltarejo,Diogo Cerveira,Wesley Arantes-Luz,Tomás Ventosela,Nélson Bragadinho,Lisandro Pontevedra,Simão Galhardas",
  bogaz:
    "Kerem Aksungur,Yusuf Demirhisar,Berkay Tunaboylu,Onur Kavaklıoğlu,Mert Sarıçimen,Arda Yelkenci,Emirhan Bozkaya,Luka Gelashvari,Barış Çınaraltı,Serkan Uluçam,Victor Ekwueme-Sani,Tolga Erguvan,Efe Karaduman,Anel Hodzikadric,Umut Poyrazlı,Kaan Iskeleli,Matheus Corvalho,Batuhan Yakamoz",
  prater:
    "Florian Zwickelbauer,Stefan Grubmüller,Lukas Pichlhofer,Dominik Traunfellner,Marko Vranješević,Sebastian Ortner-Haas,Valentin Kogelnik,Ádám Szilvássy,Raphael Mostböck,Michael Schrottwieser,Junior Adjei-Wimmer,Tobias Leutgeb,Fabian Hirschegger,Nemanja Obradinac,Paul Zauchner,Matúš Hraško,Elias Rabensteiner,Jonas Pfurtscheller",
  orloj:
    "Ondřej Vrbata,Matěj Kolovrat,Vojtěch Hrubeš,Tomáš Zálesák,Jakub Perníček,Filip Strnadel,Adam Kudrnáč,Marek Hulinsky,Dominik Šafránek,Patrik Vondruška,Samuel Ochieng-Dvorský,Jan Mlynárik,Lukáš Brzobohatý,Ivan Petrushenko,Štěpán Holoubek,David Kratochvíl,Kryštof Jelínek,Radim Pospíchal",
  havnen:
    "Mads Kjeldgaard,Emil Thorsager,Rasmus Bundgaard,Oliver Vestergren,Magnus Hauschildt,Frederik Lyngsø,Anders Myrholm,Sindre Haugsvær,Mikkel Ravnsborg,Jeppe Skovlund,Yusuf Warsame-Holm,Nikolaj Brøchner,Tobias Fuglsang,Elvar Þorsteinsson,Villads Krogh-Munk,Kwabena Asante-Friis,Aksel Dyrholm,Viktor Sandqvist",
  glafka:
    "Nikos Vardalakis,Giorgos Petromichalos,Kostas Anagnostaras,Dimitris Kalogeropoulos,Thanasis Mavrommatis,Stelios Frangoulakis,Manolis Xenakidis,Andrija Stojkanovic,Christos Liakouras,Panagiotis Zervoudakis,Emeka Obiora-Lazaros,Vangelis Daskalopoulos,Sotiris Marinakos,Arlind Hoxhallari,Lefteris Kontaxakis,Iason Chatzipetrou,Marios Theodorakakos,Rubén Olabarrieta",
  looms:
    "Jake Hollingworth,Connor Ramsbottom,Lewis Ackerley,Nathan Birtwistle,Kyle Entwistle,Rhys Penmorgan,Aidan Cleworth,Sander Ruigrok,Tyrese Bamgboye,George Haworthy,Fraser McAllory,Sam Greenhalgh,Joe Schofield-Ward,Cillian Ó Faoláin,Mason Duckworth,Luca Benedetti-Shaw,Ethan Ormerod,Ben Scholefield",
};

/** One coach per club. */
export const COACHES: Readonly<Record<string, string>> = {
  lanterns: "Martin Ellingford",
  belvedere: "Hervé Castagnol",
  verbena: "Joaquín Berlanga",
  tramuntana: "Montse Aiguader",
  isar: "Korbinian Oberleitner",
  spree: "Katrin Vollbrecht",
  navigli: "Ernesto Galbuseri",
  pigna: "Fabrizio Orsolini",
  grachten: "Marleen Hoekstede",
  farol: "Amílcar Sequeira-Brandão",
  bogaz: "Nihat Karaosman",
  prater: "Gerhard Sulzbacher",
  orloj: "Zdeněk Vysloužil",
  havnen: "Birgitte Aagesen",
  glafka: "Stavros Kyriazidis",
  looms: "Gordon Thackray",
};

export interface Referee {
  first: string;
  name: string;
  /** 0 lets play go on, 1 whistles everything. */
  strictness: number;
}
const referee = (first: string, name: string, strictness: number): Referee => ({
  first,
  name,
  strictness,
});
export const REFEREES: readonly Referee[] = [
  referee("Edwin", "Marlowick", 0.35),
  referee("Solène", "Vaucresson", 0.6),
  referee("Ignacio", "Berruezo", 0.85),
  referee("Annika", "Dorfmeister", 0.55),
  referee("Paolo", "Ventimiglio", 0.45),
  referee("Henk", "Roosendaler", 0.2),
  referee("Zofia", "Kurpiewska", 0.75),
  referee("Lars", "Ødegården", 0.5),
];
