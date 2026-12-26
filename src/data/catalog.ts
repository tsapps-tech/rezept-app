import type { Ingredient } from './types'

/**
 * Häufige Zutaten: Schreibweisen, Bild, übliche Gewichte und der Eintrag im Bundeslebensmittelschlüssel.
 *
 * Gewichte sind übliche Küchenwerte für den essbaren Teil und immer Schätzungen. Die App kennzeichnet sie so,
 * und der Nutzer kann jedes Gewicht überschreiben. Ohne BLS-Schlüssel gibt es dort keinen passenden Eintrag,
 * die Zutat bekommt dann keine Nährwerte. Spalten, getrennt durch Semikolon:
 * Namen (der erste ist der Hauptname) ; Bild ; Gewichte in g ; Dichte in g je ml (nur Flüssiges) ; BLS-Schlüssel ; w = Würzmittel
 * Zeilen mit # beginnen eine Gruppe der Auswahl.
 */
const TABLE = `
# Gemüse
Zwiebel|Zwiebeln|Speisezwiebel|Küchenzwiebel|Gemüsezwiebel; zwiebel; Stück 80, EL 10; ; G480100;
Schalotte|Schalotten; zwiebel; Stück 25; ; G485100;
Frühlingszwiebel|Frühlingszwiebeln|Lauchzwiebel|Lauchzwiebeln; kraeuter; Stück 20, Bund 120, Stange 20; ; G482100;
Knoblauch; knoblauch; Zehe 3, Stück 3, Knolle 40, TL 5; ; G490100;
Ingwer|Ingwerwurzel; ingwer; TL 5, EL 12; ; R211200;
Möhre|Möhren|Karotte|Karotten|Mohrrübe|Mohrrüben; moehre; Stück 80, Bund 500; ; G620100;
Kartoffel|Kartoffeln|Speisekartoffeln; kartoffel; Stück 90; ; K110100;
Süßkartoffel|Süßkartoffeln; suesskartoffel; Stück 250; ; K420100;
Tomate|Tomaten|Strauchtomate|Strauchtomaten|Rispentomaten|Fleischtomate|Fleischtomaten; tomate; Stück 90, Dose 400; ; G561100;
Kirschtomaten|Kirschtomate|Cherrytomaten|Cherrytomate|Cocktailtomaten|Cocktailtomate|Datteltomaten; tomate; Stück 12, Handvoll 100; ; G561100;
Dosentomaten|gehackte Tomaten|stückige Tomaten|geschälte Tomaten|Tomaten aus der Dose|Tomatenstücke; dose; Dose 400; 1.03; G568900;
Passierte Tomaten|Tomatenpassata|Passata; tomate; Dose 400, Packung 500, Flasche 700; 1.03; R161200;
Tomatenmark; tomate; EL 18, TL 6, Dose 70; ; R160000;
Getrocknete Tomaten; tomate; Stück 5; ; G560400;
Paprika|Paprikaschote|Paprikaschoten|Spitzpaprika; paprika; Stück 150; ; G543100;
Rote Paprika|rote Paprikaschote|rote Paprikaschoten; paprika; Stück 150; ; G543100;
Gelbe Paprika|gelbe Paprikaschote; paprika; Stück 150; ; G542100;
Grüne Paprika|grüne Paprikaschote; paprika; Stück 150; ; G541100;
Zucchini|Zucchino; gurke; Stück 200; ; G582100;
Gurke|Gurken|Salatgurke|Salatgurken; gurke; Stück 400; ; G520100;
Gewürzgurke|Gewürzgurken|Essiggurke|Essiggurken|saure Gurken|Cornichons; gurke; Stück 35; ; G520802;
Aubergine|Auberginen; aubergine; Stück 250; ; G510100;
Lauch|Porree; kraeuter; Stange 150, Stück 150; ; G470100;
Knollensellerie|Sellerieknolle; ; Knolle 600, Stück 600; ; G660100;
Staudensellerie|Stangensellerie|Bleichsellerie; kraeuter; Stange 40; ; G220100;
Brokkoli|Broccoli; brokkoli; Stück 350, Kopf 350; ; G312100;
Blumenkohl; ; Stück 600, Kopf 600; ; G311100;
Weißkohl; salat; Kopf 1000; ; G342100;
Rotkohl; ; Kopf 1000; ; G341100;
Rosenkohl; salat; Stück 15; ; G332100;
Grünkohl; salat; ; ; G322100;
Wirsing|Wirsingkohl; salat; Kopf 800; ; G343100;
Chinakohl; salat; Kopf 700; ; G321100;
Kohlrabi; ; Stück 200; ; G331100;
Sauerkraut; ; Dose 500, Packung 500; ; G345100;
Blattspinat|Spinat|Babyspinat|frischer Spinat|junger Spinat; salat; Handvoll 30; ; G211100;
TK-Spinat|TK-Blattspinat|Tiefkühlspinat|gefrorener Spinat; salat; Packung 450; ; G211200;
Mangold; salat; Bund 400; ; G230100;
Rucola|Rauke; salat; Handvoll 20, Bund 50; ; G130100;
Feldsalat; salat; Handvoll 25; ; G104100;
Kopfsalat|Salat|Blattsalat; salat; Kopf 250, Blatt 10; ; G105100;
Eisbergsalat; salat; Kopf 400, Blatt 15; ; G103100;
Römersalat|Romanasalat|Salatherz|Salatherzen; salat; Kopf 250, Stück 100; ; G107100;
Champignon|Champignons|weiße Champignons|braune Champignons|Pilze; pilz; Stück 18; ; K701100;
Pfifferlinge; pilz; ; ; K713100;
Steinpilze; pilz; ; ; K718100;
Shiitake|Shiitakepilze|Shiitake-Pilze; pilz; Stück 15; ; K724100;
Mais|Dosenmais|Zuckermais|Maiskörner; mais; Dose 285, Glas 285, EL 15; ; G570902;
Maiskolben; mais; Stück 200; ; G570100;
Erbsen|TK-Erbsen|grüne Erbsen|Tiefkühlerbsen; erbsen; Handvoll 40, EL 15; ; G760200;
Zuckerschoten|Zuckererbsen|Kaiserschoten; erbsen; Handvoll 40; ; G761100;
Grüne Bohnen|Buschbohnen|Prinzessbohnen; erbsen; ; ; G710100;
Kidneybohnen|Kidney-Bohnen|rote Bohnen; bohnen; Dose 255; ; H742902;
Weiße Bohnen|Cannellini-Bohnen; bohnen; Dose 240; ; H740902;
Schwarze Bohnen; bohnen; Dose 240; ; H740902;
Getrocknete Bohnen|getrocknete weiße Bohnen|getrocknete schwarze Bohnen; bohnen; Tasse 190; ; H739400;
Getrocknete Kidneybohnen; bohnen; Tasse 190; ; H742100;
Getrocknete Kichererbsen; ; Tasse 190; ; G770400;
Kichererbsen|Kichererbsen aus der Dose; ; Dose 240, Glas 230; ; H720902;
Rote Linsen; ; Tasse 180, EL 14; ; H730000;
Linsen|braune Linsen|Tellerlinsen|grüne Linsen; ; Tasse 180, EL 14; ; H725100;
Berglinsen|Belugalinsen; ; Tasse 180, EL 14; ; H725100;
Kürbis|Butternut|Butternutkürbis; ; Stück 1000; ; G581100;
Hokkaido|Hokkaidokürbis|Hokkaido-Kürbis; ; Stück 1000; ; G581000;
Rote Bete|Rote Beete; ; Stück 120; ; G613100;
Radieschen; ; Stück 10, Bund 150; ; G691100;
Rettich; ; Stück 250; ; G680100;
Spargel|weißer Spargel; ; Stange 50; ; G450100;
Grüner Spargel; kraeuter; Stange 25, Bund 400; ; G450100;
Fenchel|Fenchelknolle; ; Knolle 250, Stück 250; ; G430100;
Avocado|Avocados; avocado; Stück 140; ; F502100;
Oliven|grüne Oliven; olive; Stück 4, EL 15; ; H510802;
Schwarze Oliven; olive; Stück 4, EL 15; ; H520800;
Kapern; olive; EL 10, TL 3; ; G012902;
Artischocken|Artischockenherzen; ; Stück 40; ; G410902;
Chilischote|Chili|Chilischoten|Peperoni|Peperoncino|rote Chili; chili; Stück 10; ; G554100;w
# Obst
Apfel|Äpfel; apfel; Stück 140; ; F110100;
Birne|Birnen; birne; Stück 140; ; F130100;
Banane|Bananen; banane; Stück 115; ; F503100;
Orange|Orangen|Apfelsine|Apfelsinen; orange; Stück 160; ; F603100;
Mandarine|Mandarinen|Clementine|Clementinen; orange; Stück 60; ; F606100;
Zitrone|Zitronen|Bio-Zitrone; zitrone; Stück 60; ; F601100;
Zitronensaft|Saft einer Zitrone; zitrone; EL 15, TL 5, Spritzer 3; 1.02; F601600;
Limette|Limetten|Bio-Limette; limette; Stück 45; ; F602100;
Limettensaft; limette; EL 15, TL 5, Spritzer 3; 1.02; F602600;
Orangensaft; orange; EL 15; 1.04; F603600;
Pfirsich|Pfirsiche|Nektarine|Nektarinen; pfirsich; Stück 120; ; F203100;
Aprikose|Aprikosen; pfirsich; Stück 45; ; F201100;
Pflaume|Pflaumen|Zwetschge|Zwetschgen|Zwetschken; ; Stück 35; ; F220100;
Kirschen|Süßkirschen; kirsche; Stück 6, Handvoll 60; ; F211100;
Sauerkirschen|Schattenmorellen; kirsche; Stück 5, Glas 350; ; F212902;
Erdbeeren|Erdbeere; erdbeere; Stück 15, Handvoll 80; ; F301100;
Heidelbeeren|Blaubeeren|Heidelbeere|Blaubeere; heidelbeere; Handvoll 50, EL 12; ; F304100;
Himbeeren|Himbeere|TK-Himbeeren; ; Handvoll 50; ; F302100;
Weintrauben|Trauben; trauben; Stück 5, Handvoll 70; ; F310100;
Ananas; ananas; Scheibe 60, Dose 340; ; F501100;
Mango|Mangos; mango; Stück 250; ; F516100;
Kiwi|Kiwis; kiwi; Stück 70; ; F514100;
Wassermelone; wassermelone; ; ; F535100;
Honigmelone; melone; ; ; F533100;
Granatapfelkerne|Granatapfel; ; EL 12, Stück 150; ; F506100;
Rosinen|Sultaninen; trauben; EL 12, Handvoll 35; ; F840100;
Datteln|Medjool-Datteln; ; Stück 8; ; F504400;
Kokosnuss; kokos; ; ; ;
Kokosraspel|Kokosflocken; kokos; EL 6; ; ;
Kokosmilch; kokos; Dose 400, EL 15; 1; H154000;
# Milch, Ei & Käse
Ei|Eier|Hühnerei|Hühnereier; ei; Stück 52; ; E111100;
Eigelb|Eigelbe|Eidotter; ei; Stück 18; ; E112100;
Eiweiß|Eiklar; ei; Stück 34; ; E113100;
Milch|Vollmilch|Kuhmilch; milch; EL 15, TL 5, Tasse 200, Schuss 20; 1.03; M111300;
Fettarme Milch|Milch 1,5 %; milch; EL 15, TL 5, Tasse 200, Schuss 20; 1.03; M111200;
Hafermilch|Haferdrink; milch; EL 15, Tasse 200, Schuss 20; 1.03; C660000;
Sojamilch|Sojadrink; milch; EL 15, Tasse 200, Schuss 20; 1.03; H841100;
Mandelmilch|Mandeldrink; milch; EL 15, Tasse 200, Schuss 20; 1.01; H800000;
Buttermilch; milch; EL 15, Becher 500; 1.03; M150000;
Sahne|Schlagsahne|süße Sahne|Schlagobers; milch; Becher 200, EL 15, Schuss 20; 1; M173800;
Saure Sahne|Sauerrahm; milch; Becher 200, EL 18, TL 6; ; M172500;
Schmand; milch; Becher 200, EL 18, TL 6; ; M172700;
Crème fraîche|Creme fraiche; milch; Becher 200, EL 18, TL 6; ; M176800;
Kochsahne; milch; Becher 200, EL 15; 1.02; ;
Joghurt|Naturjoghurt; milch; Becher 150, EL 18, TL 6; ; M141300;
Griechischer Joghurt; milch; Becher 200, EL 20, TL 7; ; M141500;
Quark|Speisequark|Magerquark; milch; Packung 500, EL 25, TL 9; ; M713100;
Skyr; milch; Becher 450, EL 25; ; M710100;
Butter|weiche Butter|Süßrahmbutter; butter; EL 12, TL 5, Packung 250; ; Q630000;
Butterschmalz; butter; EL 12, TL 5; ; Q683000;
Margarine; butter; EL 12, TL 5; ; Q400000;
Parmesan|Parmesankäse; kaese; EL 6, Handvoll 25; ; M306400;
Mozzarella; ; Kugel 125, Stück 125, Packung 125; ; M032100;
Feta|Schafskäse|Fetakäse; kaese; Packung 200; ; M012200;
Hirtenkäse; kaese; Packung 200; ; M052000;
Gouda; kaese; Scheibe 25, Handvoll 30; ; M402600;
Emmentaler; kaese; Scheibe 25, Handvoll 30; ; M304600;
Cheddar; kaese; Scheibe 20, Handvoll 30; ; M303700;
Bergkäse; kaese; Scheibe 25; ; M302600;
Käse|Reibekäse|Streukäse|geriebener Käse; kaese; Scheibe 25, Handvoll 30, EL 8; ; M402600;
Frischkäse; kaese; Packung 200, EL 25, TL 9; ; M710800;
Hüttenkäse|körniger Frischkäse; milch; Becher 200, EL 25; ; M711300;
Ricotta; kaese; Becher 250, Packung 250, EL 25; ; M741600;
Mascarpone; kaese; Becher 250, Packung 250, EL 25; ; M7A6800;
Halloumi; kaese; Packung 200; ; M524500;
# Fleisch, Fisch & Tofu
Tofu|Naturtofu; ; Packung 200; ; H861000;
Räuchertofu; ; Packung 200; ; ;
Hackfleisch|gemischtes Hackfleisch|Hack; fleisch; ; ; U010100+U020100;
Rinderhackfleisch|Rinderhack|Rindergehacktes; fleisch; ; ; U010100;
Schweinehackfleisch|Mett; fleisch; ; ; U020100;
Rindfleisch|Rindergulasch; fleisch; ; ; U151100;
Rindersteak|Rumpsteak|Steak; fleisch; Stück 200; ; U131100;
Schweinefleisch|Schweinegulasch; fleisch; ; ; U554100;
Schweinefilet; fleisch; ; ; U611100;
Schweineschnitzel|Schnitzel; fleisch; Stück 150; ; U541100;
Hähnchenbrust|Hähnchenbrustfilet|Hähnchenbrustfilets|Hühnerbrust|Hähnchenfilet; haehnchen; Stück 160; ; V416100;
Hähnchenschenkel|Hähnchenkeule|Hähnchenkeulen; haehnchen; ; ; V4A5100;
Putenbrust|Putenbrustfilet|Putenschnitzel|Putenfilet; haehnchen; Stück 150; ; V486100;
Speck|Bacon|Frühstücksspeck|Speckwürfel; speck; Scheibe 12; ; W415000;
Kochschinken|gekochter Schinken|Schinken; speck; Scheibe 30; ; W424000;
Rohschinken|Schinkenspeck; speck; Scheibe 15; ; U682700;
Parmaschinken|Serrano-Schinken; speck; Scheibe 15; ; W441000;
Salami; speck; Scheibe 8; ; W140000;
Lachs|Lachsfilet|Lachsfilets; fisch; Stück 150; ; T410100;
Räucherlachs; fisch; Scheibe 25; ; T410600;
Thunfisch|Thunfisch im eigenen Saft; fisch; Dose 140; ; T121902;
Kabeljau|Kabeljaufilet|Dorsch; fisch; Stück 150; ; T204100;
Seelachs|Seelachsfilet; fisch; Stück 150; ; T207100;
Garnelen|Shrimps|Riesengarnelen|Garnele; garnele; Stück 12; ; T753200;
# Getreide & Brot
Mehl|Weizenmehl|Weizenmehl Type 405|Mehl Type 405; getreide; EL 10, TL 3, Tasse 125; ; C214100;
Weizenmehl Type 550|Mehl Type 550; getreide; EL 10, TL 3, Tasse 125; ; C214200;
Dinkelmehl|Dinkelmehl Type 630; getreide; EL 10, TL 3, Tasse 125; ; C234000;
Vollkornmehl|Weizenvollkornmehl; getreide; EL 10, TL 3, Tasse 125; ; C211000;
Roggenmehl; getreide; EL 10, TL 3, Tasse 125; ; C223300;
Speisestärke|Stärke|Maisstärke; ; EL 10, TL 3; ; C446000;
Grieß|Weichweizengrieß|Hartweizengrieß; getreide; EL 12, Tasse 160; ; C219300;
Haferflocken|zarte Haferflocken|kernige Haferflocken; getreide; EL 8, Tasse 90, Handvoll 25; ; C133000;
Paniermehl|Semmelbrösel; brot; EL 10; ; B821000;
Nudeln|Pasta|Fusilli|Penne|Farfalle|Makkaroni|Rigatoni|Tagliatelle|Bandnudeln|Linguine|Hartweizennudeln; nudeln; Packung 500; ; E401000;
Spaghetti|Spagetti; nudeln; Packung 500; ; E401000;
Vollkornnudeln|Vollkornspaghetti; nudeln; Packung 500; ; E510000;
Eiernudeln; nudeln; ; ; E432000;
Lasagneplatten; nudeln; Stück 18; ; E401000;
Gnocchi; ; Packung 500; ; K270000;
Reis|Langkornreis|Basmatireis|Jasminreis|weißer Reis; reis; Tasse 180, EL 15, Beutel 125; ; C352000;
Naturreis|Vollkornreis; reis; Tasse 180, EL 15; ; C351000;
Risottoreis|Milchreis|Rundkornreis|Arborio; reis; Tasse 190, EL 15; ; C352000;
Couscous; getreide; Tasse 170, EL 12; ; C119200;
Bulgur; getreide; Tasse 170, EL 12; ; C119100;
Quinoa; getreide; Tasse 170, EL 12; ; C118000;
Hirse; getreide; Tasse 180, EL 13; ; C332000;
Polenta|Maisgrieß; mais; Tasse 160, EL 12; ; C346000;
Brot|Graubrot|Mischbrot; brot; Scheibe 45; ; B271000;
Vollkornbrot; brot; Scheibe 50; ; B101000;
Toast|Toastbrot; brot; Scheibe 25; ; B314000;
Brötchen|Semmel|Semmeln; baguette; Stück 50; ; B511000;
Baguette|Ciabatta; baguette; Stück 250, Scheibe 15; ; B781200;
Tortilla|Tortillas|Wraps|Weizentortillas; fladen; Stück 60; ; B783012;
Blätterteig; croissant; Packung 275, Rolle 275; ; D072000;
# Backen & Süßes
Zucker|weißer Zucker|Haushaltszucker; ; EL 13, TL 4, Tasse 200, Prise 0.4; ; S111000;
Brauner Zucker|Rohrzucker|Rohrohrzucker; ; EL 13, TL 4, Tasse 200, Prise 0.4; ; S112000;
Puderzucker|Staubzucker; ; EL 9, TL 3; ; S111100;
Vanillezucker|Vanillinzucker; ; Packung 8, TL 4; ; S114000;
Honig; honig; EL 21, TL 7; 1.4; S120000;
Ahornsirup; honig; EL 20, TL 7; 1.32; S151100;
Agavendicksaft; honig; EL 20, TL 7; 1.35; ;
Marmelade|Konfitüre; erdbeere; EL 20, TL 7; ; S132000;
Schokolade|Zartbitterschokolade|dunkle Schokolade|Zartbitterkuvertüre; schokolade; Stück 5, Packung 100; ; S560000;
Vollmilchschokolade; schokolade; Stück 5, Packung 100; ; S539900;
Weiße Schokolade; ; Packung 100; ; S580000;
Kakao|Kakaopulver|Backkakao; schokolade; EL 7, TL 2.5; ; S711000;
Backpulver; ; Packung 15, TL 4; ; R421100;w
Natron; ; TL 5; ; ;w
Hefe|frische Hefe; ; Würfel 42; ; ;w
Trockenhefe; ; Packung 7, TL 3; ; ;w
Gelatine; ; Blatt 1.7, Packung 9; ; R468000;
# Öl, Soßen & Brühe
Olivenöl|natives Olivenöl|Olivenöl extra vergine; olive; EL 13.5, TL 4.5, Schuss 9; 0.915; Q120000;
Rapsöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; Q180000;
Sonnenblumenöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; Q320000;
Kokosöl; kokos; EL 13, TL 4.5; 0.92; Q550000;
Sesamöl; oel; EL 13.5, TL 4.5; 0.92; Q230000;
Öl|Speiseöl|Pflanzenöl|neutrales Öl|Bratöl; oel; EL 13.5, TL 4.5, Schuss 9; 0.92; Q940000;
Essig|Weißweinessig|Apfelessig|Weinessig|Rotweinessig; ; EL 15, TL 5, Schuss 10; 1.01; R121000;
Balsamico|Balsamicoessig|Balsamessig|Aceto Balsamico; ; EL 16, TL 5; 1.07; R125000;
Sojasauce|Sojasoße; ; EL 17, TL 6, Schuss 10; 1.15; R143000;
Senf|mittelscharfer Senf|Dijon-Senf|Dijonsenf; ; EL 16, TL 5; ; R132000;
Ketchup|Tomatenketchup; tomate; EL 17, TL 6; ; R141100;
Mayonnaise|Mayo; ; EL 14, TL 5; ; Q991000;
Pesto|grünes Pesto|Basilikumpesto; kraeuter; EL 16, TL 6, Glas 190; ; X372012;
Erdnussbutter|Erdnussmus; erdnuss; EL 16, TL 6; ; H880200;
Tahini|Tahin|Sesammus; ; EL 15, TL 5; ; Q901000;
Currypaste|rote Currypaste|gelbe Currypaste|grüne Currypaste; chili; EL 16, TL 5; ; ;
Gemüsebrühe|Brühe|Gemüsefond; suppe; EL 15; 1; X416243;
Hühnerbrühe|Geflügelbrühe; suppe; EL 15; 1; X411243;
Rinderbrühe|Fleischbrühe|Rinderfond; suppe; EL 15; 1; Y183013;
Gemüsebrühpulver|Gemüsebrühe Pulver|gekörnte Brühe; suppe; TL 4, EL 10, Würfel 10; ; ;w
# Nüsse & Samen
Mandeln|gehackte Mandeln|gehobelte Mandeln|gemahlene Mandeln|Mandelblättchen|Mandelstifte; ; Stück 1.2, Handvoll 30, EL 9; ; H210100;
Walnüsse|Walnusskerne|Walnuss; ; Stück 5, Handvoll 30, EL 8; ; H120100;
Haselnüsse|gemahlene Haselnüsse|Haselnusskerne; kastanie; Stück 1.2, Handvoll 30, EL 8; ; H130100;
Cashewkerne|Cashews|Cashewnüsse; ; Handvoll 30, EL 9; ; H170100;
Erdnüsse; erdnuss; Handvoll 30, EL 9; ; H110600;
Pinienkerne; ; EL 9, Handvoll 30; ; H320100;
Sonnenblumenkerne; sonnenblume; EL 9, Handvoll 30; ; H430100;
Kürbiskerne; ; EL 9, Handvoll 30; ; H310100;
Sesam|Sesamsamen|Sesamkörner; ; EL 9, TL 3; ; H420100;
Leinsamen; ; EL 10, TL 3; ; H410100;
Chiasamen; ; EL 11, TL 4; ; H480100;
Maronen|Esskastanien|Kastanien; kastanie; Stück 10; ; H230100;
# Kräuter & Gewürze
Petersilie|glatte Petersilie|krause Petersilie; kraeuter; Bund 30, EL 4, TL 1.5, Stängel 2, Zweig 2, Handvoll 10; ; G250100;w
Schnittlauch; kraeuter; Bund 25, EL 4; ; G081100;w
Basilikum; kraeuter; Bund 25, Blatt 0.5, EL 3, Handvoll 10, Stängel 2; ; G061000;w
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
Salz|Meersalz|Jodsalz|Speisesalz; salz; TL 6, EL 18, Prise 0.4; ; R111000;w
Pfeffer|schwarzer Pfeffer|weißer Pfeffer|Pfeffer aus der Mühle; gewuerz; TL 2.3, Prise 0.2; ; R258100;w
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
# Getränke
Wasser|kaltes Wasser|heißes Wasser|lauwarmes Wasser|Leitungswasser|Mineralwasser; wasser; EL 15, TL 5, Tasse 200, Schuss 20; 1; N110000;
Eiswürfel; eis; Stück 20; ; N110000;
Weißwein|trockener Weißwein; ; EL 15, Schuss 40; 0.99; P210000;
Rotwein|trockener Rotwein; rotwein; EL 15, Schuss 40; 0.99; P2A3000;
Bier; bier; Flasche 500; 1; P163000;
Kaffee|Espresso; ; Tasse 150; 1; N410100;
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
  group: string
}

let group = ''
export const catalog: CatalogEntry[] = TABLE.trim().split('\n').flatMap((line) => {
  if (line.startsWith('#')) { group = line.slice(2); return [] }
  const [names, picture, weights, density, bls, flags] = line.split(';').map((cell) => cell.trim())
  return {
    name: names.split('|')[0], names: names.split('|'), picture: picture || undefined,
    weights: Object.fromEntries(weights.split(',').filter(Boolean).map((pair) => {
      const [, unit, amount] = /^(\S+) ([\d.]+)$/.exec(pair.trim())!
      return [unit, Number(amount)]
    })),
    density: density ? Number(density) : undefined, bls: bls || undefined, seasoning: flags === 'w', group,
  }
})

export const GROUPS = [...new Set(catalog.map((entry) => entry.group))]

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
