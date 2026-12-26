import type { Ingredient } from './types'

/**
 * Häufige Zutaten: Schreibweisen, Bild, übliche Gewichte und der Eintrag im Bundeslebensmittelschlüssel.
 *
 * Gewichte sind übliche Küchenwerte für den essbaren Teil und immer Schätzungen. Die App kennzeichnet sie so,
 * und der Nutzer kann jedes Gewicht überschreiben. Spalten, getrennt durch Semikolon:
 * Namen (der erste ist der Hauptname) ; Bild ; Gewichte in g ; Dichte in g je ml (nur Flüssiges) ; BLS-Schlüssel ; w = Würzmittel
 */
const TABLE = `
Zwiebel|Zwiebeln|Speisezwiebel|Küchenzwiebel|Gemüsezwiebel; zwiebel; Stück 80, EL 10; ; ;
Schalotte|Schalotten; zwiebel; Stück 25; ; ;
Frühlingszwiebel|Frühlingszwiebeln|Lauchzwiebel|Lauchzwiebeln; kraeuter; Stück 20, Bund 120, Stange 20; ; ;
Knoblauch; knoblauch; Zehe 3, Stück 3, Knolle 40, TL 5; ; ;
Ingwer|Ingwerwurzel; ingwer; TL 5, EL 12; ; ;
Möhre|Möhren|Karotte|Karotten|Mohrrübe|Mohrrüben; moehre; Stück 80, Bund 500; ; ;
Kartoffel|Kartoffeln|Speisekartoffeln; kartoffel; Stück 90; ; ;
Süßkartoffel|Süßkartoffeln; suesskartoffel; Stück 250; ; ;
Tomate|Tomaten|Strauchtomate|Strauchtomaten|Rispentomaten|Fleischtomate|Fleischtomaten; tomate; Stück 90; ; ;
Kirschtomaten|Kirschtomate|Cherrytomaten|Cherrytomate|Cocktailtomaten|Cocktailtomate|Datteltomaten; tomate; Stück 12, Handvoll 100; ; ;
Dosentomaten|gehackte Tomaten|stückige Tomaten|geschälte Tomaten|Tomaten aus der Dose|Tomatenstücke; dose; Dose 400; 1.03; ;
Passierte Tomaten|Tomatenpassata|Passata; tomate; Dose 400, Packung 500, Flasche 700; 1.03; ;
Tomatenmark; tomate; EL 18, TL 6, Dose 70; ; ;
Getrocknete Tomaten; tomate; Stück 5; ; ;
Paprika|Paprikaschote|Paprikaschoten|Spitzpaprika; paprika; Stück 150; ; ;
Rote Paprika|rote Paprikaschote|rote Paprikaschoten; paprika; Stück 150; ; ;
Gelbe Paprika|gelbe Paprikaschote; paprika; Stück 150; ; ;
Grüne Paprika|grüne Paprikaschote; paprika; Stück 150; ; ;
Zucchini|Zucchino; gurke; Stück 200; ; ;
Gurke|Gurken|Salatgurke|Salatgurken; gurke; Stück 400; ; ;
Gewürzgurke|Gewürzgurken|Essiggurke|Essiggurken|saure Gurken|Cornichons; gurke; Stück 35; ; ;
Aubergine|Auberginen; aubergine; Stück 250; ; ;
Lauch|Porree; kraeuter; Stange 150, Stück 150; ; ;
Knollensellerie|Sellerieknolle; ; Knolle 600, Stück 600; ; ;
Staudensellerie|Stangensellerie|Bleichsellerie; kraeuter; Stange 40; ; ;
Brokkoli|Broccoli; brokkoli; Stück 350, Kopf 350; ; ;
Blumenkohl; ; Stück 600, Kopf 600; ; ;
Weißkohl; salat; Kopf 1000; ; ;
Rotkohl; ; Kopf 1000; ; ;
Rosenkohl; salat; Stück 15; ; ;
Grünkohl; salat; ; ; ;
Wirsing|Wirsingkohl; salat; Kopf 800; ; ;
Chinakohl; salat; Kopf 700; ; ;
Kohlrabi; ; Stück 200; ; ;
Sauerkraut; ; Dose 500, Packung 500; ; ;
Blattspinat|Spinat|Babyspinat|frischer Spinat|junger Spinat; salat; Handvoll 30; ; ;
TK-Spinat|TK-Blattspinat|Tiefkühlspinat|gefrorener Spinat; salat; Packung 450; ; ;
Mangold; salat; Bund 400; ; ;
Rucola|Rauke; salat; Handvoll 20, Bund 50; ; ;
Feldsalat; salat; Handvoll 25; ; ;
Kopfsalat|Salat|Blattsalat; salat; Kopf 250, Blatt 10; ; ;
Eisbergsalat; salat; Kopf 400, Blatt 15; ; ;
Römersalat|Romanasalat|Salatherz|Salatherzen; salat; Kopf 250, Stück 100; ; ;
Champignon|Champignons|weiße Champignons|braune Champignons|Pilze; pilz; Stück 18; ; ;
Pfifferlinge; pilz; ; ; ;
Steinpilze; pilz; ; ; ;
Shiitake|Shiitakepilze|Shiitake-Pilze; pilz; Stück 15; ; ;
Mais|Dosenmais|Zuckermais|Maiskörner; mais; Dose 285, Glas 285, EL 15; ; ;
Maiskolben; mais; Stück 200; ; ;
Erbsen|TK-Erbsen|grüne Erbsen|Tiefkühlerbsen; erbsen; Handvoll 40, EL 15; ; ;
Zuckerschoten|Zuckererbsen|Kaiserschoten; erbsen; Handvoll 40; ; ;
Grüne Bohnen|Buschbohnen|Prinzessbohnen; erbsen; ; ; ;
Kidneybohnen|Kidney-Bohnen|rote Bohnen; bohnen; Dose 255; ; ;
Weiße Bohnen|Cannellini-Bohnen; bohnen; Dose 240; ; ;
Schwarze Bohnen; bohnen; Dose 240; ; ;
Kichererbsen|Kichererbsen aus der Dose; ; Dose 240, Glas 230; ; ;
Rote Linsen; ; Tasse 180, EL 14; ; ;
Linsen|braune Linsen|Tellerlinsen|grüne Linsen; ; Tasse 180, EL 14; ; ;
Berglinsen|Belugalinsen; ; Tasse 180, EL 14; ; ;
Kürbis|Hokkaido|Hokkaidokürbis|Hokkaido-Kürbis|Butternut|Butternutkürbis; ; Stück 1000; ; ;
Rote Bete|Rote Beete; ; Stück 120; ; ;
Radieschen; ; Stück 10, Bund 150; ; ;
Rettich; ; Stück 250; ; ;
Spargel|weißer Spargel; ; Stange 50; ; ;
Grüner Spargel; kraeuter; Stange 25, Bund 400; ; ;
Fenchel|Fenchelknolle; ; Knolle 250, Stück 250; ; ;
Avocado|Avocados; avocado; Stück 140; ; ;
Oliven|grüne Oliven; olive; Stück 4, EL 15; ; ;
Schwarze Oliven; olive; Stück 4, EL 15; ; ;
Kapern; olive; EL 10, TL 3; ; ;
Artischocken|Artischockenherzen; ; Stück 40; ; ;
Chilischote|Chili|Chilischoten|Peperoni|Peperoncino|rote Chili; chili; Stück 10; ; ;w
Apfel|Äpfel; apfel; Stück 140; ; ;
Birne|Birnen; birne; Stück 140; ; ;
Banane|Bananen; banane; Stück 115; ; ;
Orange|Orangen|Apfelsine|Apfelsinen; orange; Stück 160; ; ;
Mandarine|Mandarinen|Clementine|Clementinen; orange; Stück 60; ; ;
Zitrone|Zitronen|Bio-Zitrone; zitrone; Stück 60; ; ;
Zitronensaft|Saft einer Zitrone; zitrone; EL 15, TL 5, Spritzer 3; 1.02; ;
Limette|Limetten|Bio-Limette; limette; Stück 45; ; ;
Limettensaft; limette; EL 15, TL 5, Spritzer 3; 1.02; ;
Orangensaft; orange; EL 15; 1.04; ;
Pfirsich|Pfirsiche|Nektarine|Nektarinen; pfirsich; Stück 120; ; ;
Aprikose|Aprikosen; pfirsich; Stück 45; ; ;
Pflaume|Pflaumen|Zwetschge|Zwetschgen|Zwetschken; ; Stück 35; ; ;
Kirschen|Süßkirschen|Sauerkirschen; kirsche; Stück 6, Glas 350; ; ;
Erdbeeren|Erdbeere; erdbeere; Stück 15, Handvoll 80; ; ;
Heidelbeeren|Blaubeeren|Heidelbeere|Blaubeere; heidelbeere; Handvoll 50, EL 12; ; ;
Himbeeren|Himbeere|TK-Himbeeren; ; Handvoll 50; ; ;
Weintrauben|Trauben; trauben; Stück 5, Handvoll 70; ; ;
Ananas; ananas; Scheibe 60, Dose 340; ; ;
Mango|Mangos; mango; Stück 250; ; ;
Kiwi|Kiwis; kiwi; Stück 70; ; ;
Wassermelone; wassermelone; ; ; ;
Honigmelone; melone; ; ; ;
Granatapfelkerne|Granatapfel; ; EL 12, Stück 150; ; ;
Rosinen|Sultaninen; trauben; EL 12, Handvoll 35; ; ;
Datteln|Medjool-Datteln; ; Stück 8; ; ;
Kokosnuss; kokos; ; ; ;
Kokosraspel|Kokosflocken; kokos; EL 6; ; ;
Kokosmilch; kokos; Dose 400, EL 15; 1; ;
Ei|Eier|Hühnerei|Hühnereier; ei; Stück 52; ; ;
Eigelb|Eigelbe|Eidotter; ei; Stück 18; ; ;
Eiweiß|Eiklar; ei; Stück 34; ; ;
Milch|Vollmilch|Kuhmilch; milch; EL 15, TL 5, Tasse 200, Schuss 20; 1.03; ;
Fettarme Milch|Milch 1,5 %; milch; EL 15, TL 5, Tasse 200, Schuss 20; 1.03; ;
Hafermilch|Haferdrink; milch; EL 15, Tasse 200, Schuss 20; 1.03; ;
Sojamilch|Sojadrink; milch; EL 15, Tasse 200, Schuss 20; 1.03; ;
Mandelmilch|Mandeldrink; milch; EL 15, Tasse 200, Schuss 20; 1.01; ;
Buttermilch; milch; EL 15, Becher 500; 1.03; ;
Sahne|Schlagsahne|süße Sahne|Schlagobers; milch; Becher 200, EL 15, Schuss 20; 1; ;
Saure Sahne|Sauerrahm; milch; Becher 200, EL 18, TL 6; ; ;
Schmand; milch; Becher 200, EL 18, TL 6; ; ;
Crème fraîche|Creme fraiche; milch; Becher 200, EL 18, TL 6; ; ;
Kochsahne; milch; Becher 200, EL 15; 1.02; ;
Joghurt|Naturjoghurt; milch; Becher 150, EL 18, TL 6; ; ;
Griechischer Joghurt; milch; Becher 200, EL 20, TL 7; ; ;
Quark|Speisequark|Magerquark; milch; Packung 500, EL 25, TL 9; ; ;
Skyr; milch; Becher 450, EL 25; ; ;
Butter|weiche Butter|Süßrahmbutter; butter; EL 12, TL 5, Packung 250; ; ;
Butterschmalz; butter; EL 12, TL 5; ; ;
Margarine; butter; EL 12, TL 5; ; ;
Parmesan|Parmesankäse; kaese; EL 6, Handvoll 25; ; ;
Mozzarella; ; Kugel 125, Stück 125, Packung 125; ; ;
Feta|Schafskäse|Fetakäse|Hirtenkäse; kaese; Packung 200; ; ;
Gouda; kaese; Scheibe 25, Handvoll 30; ; ;
Emmentaler; kaese; Scheibe 25, Handvoll 30; ; ;
Cheddar; kaese; Scheibe 20, Handvoll 30; ; ;
Bergkäse; kaese; Scheibe 25; ; ;
Käse|Reibekäse|Streukäse|geriebener Käse; kaese; Scheibe 25, Handvoll 30, EL 8; ; ;
Frischkäse; kaese; Packung 200, EL 25, TL 9; ; ;
Hüttenkäse|körniger Frischkäse; milch; Becher 200, EL 25; ; ;
Ricotta; kaese; Becher 250, Packung 250, EL 25; ; ;
Mascarpone; kaese; Becher 250, Packung 250, EL 25; ; ;
Halloumi; kaese; Packung 200; ; ;
Tofu|Naturtofu; ; Packung 200; ; ;
Räuchertofu; ; Packung 200; ; ;
Hackfleisch|gemischtes Hackfleisch|Hack; fleisch; ; ; ;
Rinderhackfleisch|Rinderhack|Rindergehacktes; fleisch; ; ; ;
Schweinehackfleisch|Mett; fleisch; ; ; ;
Rindfleisch|Rindergulasch; fleisch; ; ; ;
Rindersteak|Rumpsteak|Steak; fleisch; Stück 200; ; ;
Schweinefleisch|Schweinegulasch; fleisch; ; ; ;
Schweinefilet; fleisch; ; ; ;
Schweineschnitzel|Schnitzel; fleisch; Stück 150; ; ;
Hähnchenbrust|Hähnchenbrustfilet|Hähnchenbrustfilets|Hühnerbrust|Hähnchenfilet|Hähnchen|Hühnchen; haehnchen; Stück 160; ; ;
Hähnchenschenkel|Hähnchenkeule|Hähnchenkeulen; haehnchen; ; ; ;
Putenbrust|Putenbrustfilet|Putenschnitzel|Putenfilet; haehnchen; Stück 150; ; ;
Speck|Bacon|Frühstücksspeck|Speckwürfel; speck; Scheibe 12; ; ;
Kochschinken|gekochter Schinken|Schinken; speck; Scheibe 30; ; ;
Rohschinken|Serrano-Schinken|Parmaschinken; speck; Scheibe 15; ; ;
Salami; speck; Scheibe 8; ; ;
Lachs|Lachsfilet|Lachsfilets; fisch; Stück 150; ; ;
Räucherlachs; fisch; Scheibe 25; ; ;
Thunfisch|Thunfisch im eigenen Saft; fisch; Dose 140; ; ;
Kabeljau|Kabeljaufilet|Dorsch; fisch; Stück 150; ; ;
Seelachs|Seelachsfilet; fisch; Stück 150; ; ;
Garnelen|Shrimps|Riesengarnelen|Garnele; garnele; Stück 12; ; ;
Mehl|Weizenmehl|Weizenmehl Type 405|Mehl Type 405; getreide; EL 10, TL 3, Tasse 125; ; ;
Weizenmehl Type 550|Mehl Type 550; getreide; EL 10, TL 3, Tasse 125; ; ;
Dinkelmehl|Dinkelmehl Type 630; getreide; EL 10, TL 3, Tasse 125; ; ;
Vollkornmehl|Weizenvollkornmehl; getreide; EL 10, TL 3, Tasse 125; ; ;
Roggenmehl; getreide; EL 10, TL 3, Tasse 125; ; ;
Speisestärke|Stärke|Maisstärke; ; EL 10, TL 3; ; ;
Grieß|Weichweizengrieß|Hartweizengrieß; getreide; EL 12, Tasse 160; ; ;
Haferflocken|zarte Haferflocken|kernige Haferflocken; getreide; EL 8, Tasse 90, Handvoll 25; ; ;
Paniermehl|Semmelbrösel; brot; EL 10; ; ;
Nudeln|Pasta|Fusilli|Penne|Farfalle|Makkaroni|Rigatoni|Tagliatelle|Bandnudeln|Linguine|Hartweizennudeln; nudeln; Packung 500; ; ;
Spaghetti|Spagetti; nudeln; Packung 500; ; ;
Vollkornnudeln|Vollkornspaghetti; nudeln; Packung 500; ; ;
Eiernudeln; nudeln; ; ; ;
Lasagneplatten; nudeln; Stück 18; ; ;
Gnocchi; ; Packung 500; ; ;
Reis|Langkornreis|Basmatireis|Jasminreis|weißer Reis; reis; Tasse 180, EL 15, Beutel 125; ; ;
Naturreis|Vollkornreis; reis; Tasse 180, EL 15; ; ;
Risottoreis|Milchreis|Rundkornreis|Arborio; reis; Tasse 190, EL 15; ; ;
Couscous; getreide; Tasse 170, EL 12; ; ;
Bulgur; getreide; Tasse 170, EL 12; ; ;
Quinoa; getreide; Tasse 170, EL 12; ; ;
Hirse; getreide; Tasse 180, EL 13; ; ;
Polenta|Maisgrieß; mais; Tasse 160, EL 12; ; ;
Brot|Graubrot|Mischbrot; brot; Scheibe 45; ; ;
Vollkornbrot; brot; Scheibe 50; ; ;
Toast|Toastbrot; brot; Scheibe 25; ; ;
Brötchen|Semmel|Semmeln; baguette; Stück 50; ; ;
Baguette|Ciabatta; baguette; Stück 250, Scheibe 15; ; ;
Tortilla|Tortillas|Wraps|Weizentortillas; fladen; Stück 60; ; ;
Blätterteig; croissant; Packung 275, Rolle 275; ; ;
Zucker|weißer Zucker|Haushaltszucker; ; EL 13, TL 4, Tasse 200, Prise 0.4; ; ;
Brauner Zucker|Rohrzucker|Rohrohrzucker; ; EL 13, TL 4, Tasse 200, Prise 0.4; ; ;
Puderzucker|Staubzucker; ; EL 9, TL 3; ; ;
Vanillezucker|Vanillinzucker; ; Packung 8, TL 4; ; ;
Honig; honig; EL 21, TL 7; 1.4; ;
Ahornsirup; honig; EL 20, TL 7; 1.32; ;
Agavendicksaft; honig; EL 20, TL 7; 1.35; ;
Marmelade|Konfitüre; erdbeere; EL 20, TL 7; ; ;
Schokolade|Zartbitterschokolade|dunkle Schokolade|Zartbitterkuvertüre; schokolade; Stück 5, Packung 100; ; ;
Vollmilchschokolade; schokolade; Stück 5, Packung 100; ; ;
Weiße Schokolade; ; Packung 100; ; ;
Kakao|Kakaopulver|Backkakao; schokolade; EL 7, TL 2.5; ; ;
Backpulver; ; Packung 15, TL 4; ; ;w
Natron; ; TL 5; ; ;w
Hefe|frische Hefe; ; Würfel 42; ; ;
Trockenhefe; ; Packung 7, TL 3; ; ;
Gelatine; ; Blatt 1.7, Packung 9; ; ;
Olivenöl|natives Olivenöl|Olivenöl extra vergine; olive; EL 13.5, TL 4.5, Schuss 9; 0.915; ;
Rapsöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; ;
Sonnenblumenöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; ;
Kokosöl; kokos; EL 13, TL 4.5; 0.92; ;
Sesamöl; oel; EL 13.5, TL 4.5; 0.92; ;
Öl|Speiseöl|Pflanzenöl|neutrales Öl|Bratöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; ;
Essig|Weißweinessig|Apfelessig|Weinessig|Rotweinessig; ; EL 15, TL 5, Schuss 10; 1.01; ;
Balsamico|Balsamicoessig|Balsamessig|Aceto Balsamico; ; EL 16, TL 5; 1.07; ;
Sojasauce|Sojasoße; ; EL 17, TL 6, Schuss 10; 1.15; ;
Senf|mittelscharfer Senf|Dijon-Senf|Dijonsenf; ; EL 16, TL 5; ; ;
Ketchup|Tomatenketchup; tomate; EL 17, TL 6; ; ;
Mayonnaise|Mayo; ; EL 14, TL 5; ; ;
Pesto|grünes Pesto|Basilikumpesto; kraeuter; EL 16, TL 6, Glas 190; ; ;
Erdnussbutter|Erdnussmus; erdnuss; EL 16, TL 6; ; ;
Tahini|Tahin|Sesammus; ; EL 15, TL 5; ; ;
Currypaste|rote Currypaste|gelbe Currypaste|grüne Currypaste; chili; EL 16, TL 5; ; ;
Gemüsebrühe|Brühe|Gemüsefond; suppe; EL 15; 1; ;
Hühnerbrühe|Geflügelbrühe; suppe; EL 15; 1; ;
Rinderbrühe|Fleischbrühe|Rinderfond; suppe; EL 15; 1; ;
Gemüsebrühpulver|Gemüsebrühe Pulver|gekörnte Brühe; suppe; TL 4, EL 10, Würfel 10; ; ;w
Mandeln|gehackte Mandeln|gehobelte Mandeln|gemahlene Mandeln|Mandelblättchen|Mandelstifte; ; Stück 1.2, Handvoll 30, EL 9; ; ;
Walnüsse|Walnusskerne|Walnuss; ; Stück 5, Handvoll 30, EL 8; ; ;
Haselnüsse|gemahlene Haselnüsse|Haselnusskerne; kastanie; Stück 1.2, Handvoll 30, EL 8; ; ;
Cashewkerne|Cashews|Cashewnüsse; ; Handvoll 30, EL 9; ; ;
Erdnüsse; erdnuss; Handvoll 30, EL 9; ; ;
Pinienkerne; ; EL 9, Handvoll 30; ; ;
Sonnenblumenkerne; sonnenblume; EL 9, Handvoll 30; ; ;
Kürbiskerne; ; EL 9, Handvoll 30; ; ;
Sesam|Sesamsamen|Sesamkörner; ; EL 9, TL 3; ; ;
Leinsamen; ; EL 10, TL 3; ; ;
Chiasamen; ; EL 11, TL 4; ; ;
Maronen|Esskastanien|Kastanien; kastanie; Stück 10; ; ;
Petersilie|glatte Petersilie|krause Petersilie; kraeuter; Bund 30, EL 4, TL 1.5, Stängel 2, Zweig 2, Handvoll 10; ; ;w
Schnittlauch; kraeuter; Bund 25, EL 4; ; ;w
Basilikum; kraeuter; Bund 25, Blatt 0.5, EL 3, Handvoll 10, Stängel 2; ; ;w
Dill; kraeuter; Bund 25, EL 3; ; ;w
Koriander|frischer Koriander|Koriandergrün; kraeuter; Bund 30, EL 3, Handvoll 10; ; ;w
Minze; kraeuter; Bund 25, Blatt 0.4, Stängel 2, Handvoll 10; ; ;w
Thymian; kraeuter; Zweig 1, TL 1, EL 3; ; ;w
Rosmarin; kraeuter; Zweig 2, TL 1, EL 3; ; ;w
Oregano; kraeuter; TL 1, EL 3, Prise 0.2; ; ;w
Majoran; kraeuter; TL 1, EL 3; ; ;w
Salbei; kraeuter; Blatt 0.5; ; ;w
Lorbeerblatt|Lorbeerblätter|Lorbeer; kraeuter; Stück 0.2, Blatt 0.2; ; ;w
Italienische Kräuter|Kräuter der Provence|Kräuter|gemischte Kräuter|TK-Kräuter; kraeuter; TL 1, EL 3; ; ;w
Salz|Meersalz|Jodsalz|Speisesalz; salz; TL 6, EL 18, Prise 0.4; ; ;w
Pfeffer|schwarzer Pfeffer|weißer Pfeffer|Pfeffer aus der Mühle; gewuerz; TL 2.3, Prise 0.2; ; ;w
Paprikapulver|Paprikapulver edelsüß|Paprikapulver rosenscharf|geräuchertes Paprikapulver|edelsüßes Paprikapulver; gewuerz; TL 2.3, EL 7, Prise 0.2; ; ;w
Chilipulver|Chiliflocken|Cayennepfeffer; chili; TL 2, Prise 0.2, Msp. 0.3; ; ;w
Currypulver|Curry; gewuerz; TL 2, EL 6; ; ;w
Kreuzkümmel|Cumin; gewuerz; TL 2, EL 6; ; ;w
Kümmel; gewuerz; TL 2; ; ;w
Kurkuma; gewuerz; TL 2.5; ; ;w
Zimt|Zimtpulver; gewuerz; TL 2.5, Prise 0.2; ; ;w
Muskat|Muskatnuss; gewuerz; Prise 0.2, TL 2; ; ;w
Garam Masala; gewuerz; TL 2, EL 6; ; ;w
Knoblauchpulver; knoblauch; TL 3; ; ;w
Vanilleschote|Vanille; gewuerz; Stück 3; ; ;w
Wasser|kaltes Wasser|heißes Wasser|lauwarmes Wasser|Leitungswasser|Mineralwasser; wasser; EL 15, TL 5, Tasse 200, Schuss 20; 1; ;
Eiswürfel; eis; Stück 20; ; ;
Weißwein|trockener Weißwein; ; EL 15, Schuss 40; 0.99; ;
Rotwein|trockener Rotwein; rotwein; EL 15, Schuss 40; 0.99; ;
Bier; bier; Flasche 500; 1; ;
Kaffee|Espresso; ; Tasse 150; 1; ;
`

export interface CatalogEntry {
  name: string
  names: string[]
  picture?: string
  /** Übliches Gewicht in g je Einheit, geschätzt. „Stück“ gilt auch ohne Einheit. */
  weights: Record<string, number>
  density?: number
  bls?: string
  seasoning: boolean
}

export const catalog: CatalogEntry[] = TABLE.trim().split('\n').map((line) => {
  const [names, picture, weights, density, bls, flags] = line.split(';').map((cell) => cell.trim())
  return {
    name: names.split('|')[0], names: names.split('|'), picture: picture || undefined,
    weights: Object.fromEntries(weights.split(',').filter(Boolean).map((pair) => {
      const [, unit, amount] = /^(\S+) ([\d.]+)$/.exec(pair.trim())!
      return [unit, Number(amount)]
    })),
    density: density ? Number(density) : undefined, bls: bls || undefined, seasoning: flags === 'w',
  }
})

export const plain = (text: string) => text.toLocaleLowerCase('de').normalize('NFC').replace(/[„“"*]/g, '').replace(/\s+/g, ' ').trim()

const byName = new Map(catalog.flatMap((entry) => entry.names.map((name) => [plain(name), entry] as const)))
export const byBls = new Map(catalog.filter((entry) => entry.bls).map((entry) => [entry.bls!, entry]))

/**
 * Beiwörter, die am Lebensmittel nichts Wesentliches ändern. „Getrocknet“, „geräuchert“, „gekocht“ oder „fettarm“
 * fehlen absichtlich: Sie ändern die Nährwerte, die Zutat bleibt dann lieber offen als falsch zugeordnet.
 */
const HARMLESS = new RegExp(`^(${[
  'frisch', 'groß', 'klein', 'mittelgroß', 'mittler', 'dick', 'dünn', 'reif', 'vollreif', 'jung', 'zart', 'weich', 'kalt', 'zimmerwarm', 'lauwarm',
  'geschält', 'gehackt', 'gewürfelt', 'geschnitten', 'gerieben', 'gepresst', 'gehobelt', 'zerdrückt', 'entsteint', 'entkernt', 'zerlassen', 'flüssig',
  'rot', 'gelb', 'weiß', 'bunt', 'festkochend', 'mehligkochend', 'mehlig', 'kochend', 'unbehandelt', 'ungesalzen', 'gestrichen', 'gehäuft',
].join('|')})(e|er|es|en|em)?$|^(bio|bio-|fein|grob|frisch|ca\\.?|vorwiegend|evtl\\.?|optional)$`)

/** Eindeutiger Treffer für die Nährwerte. Lieber keiner als ein falscher. */
export function findEntry(name: string): CatalogEntry | undefined {
  const words = plain(name).replace(/\(.*?\)/g, ' ').trim().split(' ')
  while (words.length) {
    const hit = byName.get(words.join(' '))
    if (hit) return hit
    if (words.length === 1 || !HARMLESS.test(words[0])) return undefined
    words.shift()
  }
  return undefined
}

const endings = [...byName].filter(([name]) => name.length >= 4).sort(([a], [b]) => b.length - a.length)
/** Nicht jede Zusammensetzung sieht aus wie ihr Grundwort. */
const MISLEADING = /(leber|frucht|erd|kakao|pflanzen|soja)(wurst|butter|milch)$/

/** Bild für eine Zutat. Darf großzügiger sein als die Nährwerte: „Romatomaten“ zeigen eine Tomate. */
export function pictureFor(name: string): string | undefined {
  const exact = findEntry(name)
  if (exact) return exact.picture
  const text = plain(name)
  const parts = text.split(/[ ,/]+/)
  for (const [ending, entry] of endings) {
    if (parts.includes(ending) || (ending.length >= 5 && parts.some((part) => part.endsWith(ending) && !MISLEADING.test(part)))) return entry.picture
  }
  return undefined
}

export const isSeasoning = (ingredient: Ingredient) => findEntry(ingredient.name)?.seasoning ?? false
