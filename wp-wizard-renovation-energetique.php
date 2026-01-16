<?php

 /**
  * Plugin Name: 		Wizard Rénovation Énergétique
  * Plugin URI:        	https://github.com/khadijahr  
  * Description:       	Formulaire interactif multi-étapes pour simuler des travaux de rénovation énergétique. Calcule automatiquement les économies d'énergie, les subventions (MaPrimeRénov, CEE), les coûts des travaux et la classe énergétique cible. Inclut un système d'envoi d'email personnalisé avec les résultats détaillés de la simulation.
  * Version:           	1.1.8
  * Requires at least: 	6.7
  * Requires PHP:      	7.0
  * Author:            	Khadija Har
  * Author URI:        	https://github.com/khadijahr  
  * License:           	GPL v3 or later
  * License URI:       	https://www.gnu.org/licenses/gpl-3.0.html
 */

if (!defined('ABSPATH')) exit; // Sécurité

// Ajouter les styles et scripts
function wef_enqueue_assets() {
    wp_enqueue_style('wef-styles', plugin_dir_url(__FILE__) . 'assets/css/wp-style_.css');
    wp_enqueue_script('wef-scripts', plugin_dir_url(__FILE__) . 'assets/js/script.js', array('jquery'), '1.0', true);
    // Inclure le script JavaScript uniquement sur la page des résultats   
    wp_register_script('simulation-results', plugin_dir_url(__FILE__) . 'assets/js/simulation-results.js', [], null, true );

    // Charger le module uniquement si le shortcode est utilisé
    if (is_page('resultats-simulation')) {
        wp_enqueue_script('simulation-results', null, [], null, true);
    }

    wp_enqueue_script(
        'wp-details-simulation', // Identifiant unique
        plugin_dir_url(__FILE__) . 'assets/js/wp-detail-simulation.js', 
        array('jquery'), 
        null, 
        true
    );

    // Passer l'URL du dossier des images au script JS
    wp_localize_script('wp-details-simulation', 'pluginData', array(
        'imageBaseUrl' => plugin_dir_url(__FILE__) . 'assets/images/icons_detail/'
    ));

    // Charger le script uniquement sur la page spécifique
    if (is_page('details-simulation')) {
        wp_enqueue_script('wp-details-simulation');
    }

    wp_enqueue_script('simulationCost-shortcode', plugin_dir_url(__FILE__) . 'assets/js/simulationCost.js', array(), '1.0', true);
    wp_enqueue_script('costForecast-shortcode', plugin_dir_url(__FILE__) . 'assets/js/costForecast.js', array(), '1.0', true);
    wp_enqueue_script('selectedWork-shortcode', plugin_dir_url(__FILE__) . 'assets/js/selectedWork.js', array(), '1.0', true);
    wp_enqueue_script('simulation-script', plugin_dir_url(__FILE__) . 'assets/js/mail-simulation.js', array(), '1.0', true);
}
add_action('wp_enqueue_scripts', 'wef_enqueue_assets');


// Ajouter l'attribut type="module" aux scripts spécifiques
function add_module_type_attribute($tag, $handle, $src) {
    $module_scripts = ['wef-scripts', 'simulation-script'];
    
    if (in_array($handle, $module_scripts)) {
        return str_replace('src', 'type="module" src', $tag);
    }

    return $tag;
}
add_filter('script_loader_tag', 'add_module_type_attribute', 10, 3);


// Rendre le formulaire via un shortcode
function wef_render_form() {
    ob_start();
    ?>
    <div id="wizard-energy-form">
        <div class="progress-bar">
            <div class="step completed"></div>
            <div class="step"></div>
            <div class="step"></div>
            <div class="step"></div>
            <div class="step"></div>
        </div>

        <form id="energyForm">
            <!-- Étape 1 -->
            <div class="wizard-step" data-step="1">
                <div class="energy-form-group mt-4">
                    <label for="surface" class="energy-form-label">Surface de votre logement (m²) *</label>
                    <input type="number" id="surface" name="surface" class="energy-form-input" required>
                </div>
                
                <div class="energy-form-group mt-4">
                    <label for="floorNumber" class="energy-form-label">Nombre de niveaux *</label>
                    <input type="number" id="floorNumber" name="floorNumber" class="energy-form-input" required>
                </div>

                <div class="energy-form-group-btn mt-6">                        
                    <button type="button" class="next-btn">Continuer</button>
                </div>
            </div>
            
            <!-- Étape 2 -->
            <div class="wizard-step" data-step="2" style="display: none;">
                <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>

                <div class="energy-form-group mt-4">
                    <label for="currentHeatType" class="energy-form-label">Quel type de chauffage principal avez-vous ? *</label>
                    <div class="heat-type-options">
                        <label class="heat-type-card">
                            <input type="radio" name="currentHeatType" value="elecBill" required>
                            <div class="heat-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/electricity-icon.png'; ?>" alt="Électricité">
                            </div>
                            <span>Électrique</span>
                        </label>
                        <label class="heat-type-card">
                            <input type="radio" name="currentHeatType" value="gasBill">
                            <div class="heat-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/gas-icon.png'; ?>" alt="Gaz">
                            </div>
                            <span>Gaz</span>
                        </label>
                        <label class="heat-type-card">
                            <input type="radio" name="currentHeatType" value="woodBill">
                            <div class="heat-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/wood-icon.png'; ?>" alt="Bois">
                            </div>
                            <span>Bois</span>
                        </label>
                        <label class="heat-type-card">
                            <input type="radio" name="currentHeatType" value="fuelBill">
                            <div class="heat-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/fuel-icon.png'; ?>" alt="Fuel">
                            </div>
                            <span>Fuel</span>
                        </label>
                    </div>

                    <div style="display: none;">
                        <!-- Champs pour les valeurs de factures -->
                        <label for="elecBill">Électricité :</label>
                        <input type="number" id="elecBill" name="elecBill" value="0"><br>

                        <label for="gasBill">Gaz :</label>
                        <input type="number" id="gasBill" name="gasBill" value="0"><br>

                        <label for="woodBill">Bois :</label>
                        <input type="number" id="woodBill" name="woodBill" value="0"><br>

                        <label for="fuelBill">Fuel :</label>
                        <input type="number" id="fuelBill" name="fuelBill" value="0"><br>
                    </div>

                </div>

                <div class="energy-form-group-btn mt-6">  
                    <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>
                    <button type="button" class="next-btn">Continuer</button>
                </div>
            </div>


            <!-- Étape 3 -->
            <div class="wizard-step" data-step="3" style="display: none;">
                <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>

                <div class="energy-form-group-container mt-4">
                    <div class="energy-form-group">
                        <label for="currentlHeatBill" class="energy-form-label">Facture annuelle</label>
                        <input type="number" id="currentlHeatBill" name="currentlHeatBill" class="energy-form-input" required>
                    </div>

                    <div class="energy-form-group">
                        <label for="yearlyIncome" class="energy-form-label">Revenu Annuel (€):</label>
                        <input type="number" id="yearlyIncome" name="yearlyIncome" class="energy-form-input" required>
                    </div>
                
                </div>                

                <div class="energy-form-group mt-4">
                    <label for="zipCode" class="energy-form-label">Code Postal:</label>
                    <input type="number" id="zipCode" name="zipCode" class="energy-form-input" required>
                </div>
                
                <div class="energy-form-group-btn mt-6">  
                    <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>
                    <button type="button" class="next-btn">Continuer</button>
                </div>
            </div>

            <!-- Étape 4 -->
            <div class="wizard-step" data-step="4" style="display: none;">
                <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>

                <div class="energy-form-group mt-4">
                  <label for="options" class="energy-form-label">Travaux à réaliser *</label>
                    <fieldset class="mt-2">
                        <div class="checkbox-grid">
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="top">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/top.svg'; ?>" alt="top">
                                </div>
                                <span>Isolation des combles</span>
                            </label>
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="inWall">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/inwalls.svg'; ?>" alt="inWall">
                                </div>
                                <span>Isolation des murs par l'intérieur</span>
                            </label>
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="outWall">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/outwalls.svg'; ?>" alt="outWall" style="opacity: 0.5;">
                                </div>
                                <span>Isolation des murs par l'extérieur</span>
                            </label>
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="ground">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/floors.svg'; ?>" alt="ground">
                                </div>
                                <span>Isolation du sol</span>
                            </label>
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="window">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/window.svg'; ?>" alt="window">
                                </div>
                                <span>Isolation des fenêtres</span>
                            </label>
                            <label class="checkbox-item">
                                <input type="checkbox" name="options" value="door">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/door.svg'; ?>" alt="door">
                                </div>
                                <span>Isolation des portes</span>
                            </label>
                        </div>
                    </fieldset>
                </div>
				
				<div class="energy-form-group mt-4">
                    <label for="heatingSystem" class="energy-form-label">Nouveau système de chauffage*</label>
                    <fieldset id="heatingSystem" class="mt-2">
                        <div class="radio-grid">
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="">
                                <span>Pas de nouveau système</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="electricRadiators">  
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/electricRadiators.svg'; ?>" alt="electricRadiators">
                                </div>                           
                                <span>Radiateurs à Inertie</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="gasCondensingBoiler">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/gasCondensingBoiler.svg'; ?>" alt="gasCondensingBoiler">
                                </div> 
                                <span>Chaudière à condensation</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="woodBoiler">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/woodBoiler.svg'; ?>" alt="woodBoiler">
                                </div> 
                                <span>Chaudière à bois</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="heatPump">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/heatPump.svg'; ?>" alt="heatPump">
                                </div>
                                <span>Pompe à chaleur</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="woodInsert">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/woodInsert.svg'; ?>" alt="woodInsert">
                                </div>
                                <span>Insert à bois</span>
                            </label>
                            <label class="radio-item">
                                <input type="radio" name="heatingSystem" value="woodStove">
                                <div class="heat-icon">
                                    <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icons/woodStove.svg'; ?>" alt="woodStove">
                                </div>
                                <span>Poêle à bois</span>
                            </label>
                        </div>
                    </fieldset>
                   
                </div>
                
                <div class="energy-form-group-btn mt-6">  
                    <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>
                    <button type="button" class="next-btn">Continuer</button>
                </div>

            </div>

            <!-- Étape 5 -->
            <div class="wizard-step" data-step="5" style="display: none;">  
                <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>              
                
                <div class="energy-form-group mt-4">
                    <label class="energy-form-label">Nombre de personnes dans votre foyer *</label>
                    <div class="person-options">
                        <label class="person-card">
                            <input type="radio" id="numberOfPersons" name="numberOfPersons" value="1" required>
                            <div class="person-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/pers/pers-1.png'; ?>" alt="Une personne">
                            </div>
                            <span>Une personne</span>
                        </label>
                        <label class="person-card">
                            <input type="radio" id="numberOfPersons" name="numberOfPersons" value="2">
                            <div class="person-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/pers/pers-2.png'; ?>" alt="Deux personnes">
                            </div>
                            <span>2 personnes</span>
                        </label>
                        <label class="person-card">
                            <input type="radio" id="numberOfPersons" name="numberOfPersons" value="3">
                            <div class="person-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/pers/pers-3.png'; ?>" alt="Trois personnes">
                            </div>
                            <span>3 personnes</span>
                        </label>
                        <label class="person-card">
                            <input type="radio" id="numberOfPersons" name="numberOfPersons" value="4">
                            <div class="person-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/pers/pers-4.png'; ?>" alt="Quatre personnes">
                            </div>
                            <span>4 personnes</span>
                        </label>
                        <label class="person-card">
                            <input type="radio" id="numberOfPersons" name="numberOfPersons" value="5">
                            <div class="person-icon">
                                <img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/pers/pers-5.png'; ?>" alt="Cinq personnes">
                            </div>
                            <span>5 personnes</span>
                        </label>
                    </div>
                </div>

                <div class="energy-form-group-btn mt-6">  
                    <button type="button" class="prev-btn"><img src="<?php echo plugin_dir_url(__FILE__) . 'assets/images/icon-arrow.png'; ?>"  alt="icon arrow"> Précédent</button>
                    <button type="submit" class="submit-btn">Lancer la simulation</button>
                </div>
                
            </div>
        </form>
    </div>
    <?php
    return ob_get_clean();
}
add_shortcode('simulation_renovation', 'wef_render_form');


function display_simulation_results() {
    // Conteneur pour le tableau des résultats
    ob_start();
    ?>
    <div id="simulationResult">
        <p>Chargement des résultats...</p>
    </div>
    <script type="module" src="<?php echo plugin_dir_url(__FILE__) . '/assets/js/simulation-results.js'; ?>"></script>
    <?php
    return ob_get_clean();
}
add_shortcode('results_simulation', 'display_simulation_results');


function display_simulation_details() {
    // Conteneur pour le contenu dynamique
    ob_start();
    ?>
    <div id="simulationContainer" class="simulation-results">
        <table cellspacing="0" cellpadding="5" class="styled-table">
            <thead>
                <tr>
                    <th>Type de travaux</th>
                    <th>Couts des travaux</th>
                    <th>Subvention</th>
                </tr>
            </thead>
            <tbody id="table1">
                <tr>
                    <td colspan="4">Chargement des données...</td>
                </tr>
            </tbody>
        </table>
        <div id="savingsContainer" >
            <p id="savingsLabel" style="font-weight: 700; font-size: 20px; font-family: 'Inter Tight', sans-serif; text-align: center;">
                Vous pouvez économiser jusqu'à...
            </p>
            <p id="savings" style="font-size: 22px; font-weight: 500; font-family: 'Inter Tight', sans-serif; text-align: center;"></p>
        </div>
        <p id="classeEnergetiqueCibleLabel" style="font-weight: 700; font-size: 20px; font-family: 'Inter Tight', sans-serif; text-align: center;">Et atteindre la classe énergétique :</p>
        <p id="classeEnergetiqueCible" style="font-size: 22px; font-weight: 500; font-family: 'Inter Tight', sans-serif; text-align: center;"></p>
    </div>
    <script type="module" src="<?php echo plugin_dir_url(__FILE__) . 'assets/js/wp-detail-simulation.js'; ?>"></script>
    <?php
    return ob_get_clean();
}
add_shortcode('simulation_details', 'display_simulation_details');


function simulation_cost_shortcode() {
    // Ajouter un conteneur pour le JavaScript
    ob_start();
    ?>
    <div id="simulationCost"></div>
    <script type="module" src="<?php echo plugin_dir_url(__FILE__) . 'assets/js/simulationCost.js'; ?>"></script>
    <?php
    return ob_get_clean();
}
add_shortcode('simulation_cost', 'simulation_cost_shortcode');


function costForecast_cost_shortcode() {
    // Ajouter un conteneur pour le JavaScript
    ob_start();
    ?>
    <div id="costForecast"></div>
    <script type="module" src="<?php echo plugin_dir_url(__FILE__) . '/assets/js/costForecast.js'; ?>"></script>
    <?php
    return ob_get_clean();
}
add_shortcode('costForecast_cost', 'costForecast_cost_shortcode');

function selectedWork_cost_shortcode() {
    // Ajouter un conteneur pour le JavaScript
    ob_start();
    ?>
    <div id="selectedWork"></div>
    <script type="module" src="<?php echo plugin_dir_url(__FILE__) . '/assets/js/selectedWork.js'; ?>"></script>
    <?php
    return ob_get_clean();
}
add_shortcode('selectedWork_cost', 'selectedWork_cost_shortcode');


/*****************/

function afficher_formulaire() {
    ?>
    
    <form id="simulationForm" method="post" action="" onsubmit="return verifierSimulationDetails();">
        <div class="form-group">
            <div class="input-box">
                <label for="prenom" class="form-label">Prénom <span class="required">*</span></label>
                <input type="text" id="prenom" name="prenom" required>
            </div>
            <div class="input-box">
                <label for="nom" class="form-label">Nom <span class="required">*</span></label>
                <input type="text" id="nom" name="nom" required>
            </div>
        </div>

        <div class="form-group">
            <div class="input-box">
                <label for="telephone" class="form-label">Téléphone <span class="required">*</span></label>
                <input type="tel" id="telephone" name="telephone" required>
            </div>
            <div class="input-box">
                <label for="email" class="form-label">Email <span class="required">*</span></label>
                <input type="email" id="email" name="email" required>
            </div>
        </div>

        <div class="form-group">
            <div class="input-box">
                <label for="message" class="form-label">Message </label>
                <textarea id="message" name="message"></textarea>
            </div>
        </div>

        <!-- Champ caché pour stocker les détails de la simulation -->
        <input type="hidden" name="simulation_details" id="simulation_details">
        
        <input type="submit" class="btn-submit" name="envoyer" value="Envoyer">
    </form>

    <?php
}


function traiter_formulaire() {
    if ($_SERVER["REQUEST_METHOD"] == "POST") {

        $nom = sanitize_text_field($_POST['nom']);
        $prenom = sanitize_text_field($_POST['prenom']);

        $email = sanitize_email($_POST['email']);
        $message = sanitize_textarea_field($_POST['message']);
        // $simulation_details = sanitize_textarea_field($_POST['simulation_details']);
        $simulation_details = urldecode($_POST['simulation_details']);


        // Vérification : Ne pas envoyer si le champ est vide
        if (empty($simulation_details)) {
            echo '<p style="color: red;">Erreur : les détails de la simulation sont absents.</p>';
            return;
        }
        
        $to = sanitize_email($_POST['email']); // Destinataire
        $subject = "Détails de votre simulation"; // Sujet du mail
        
        $headers = [
            "From: EcoRenovAction <wordpress@simulrenovactioncom.wpcomstaging.com>",
            // "Reply-To: h.khadija@astraldigital.ma",
            "Return-Path: wordpress@simulrenovactioncom.wpcomstaging.com",
            "Content-Type: text/html; charset=UTF-8",
        ];

        // Envoyer l'email
        wp_mail($to, $subject, $body, $headers);


        $body = "
            <html>
            <head>
                <title>Nouvelle Simulation</title>
                <style>
                    body { font-family: Arial, sans-serif; color: #404b44; }
                    .container { width: 100%; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #ddd; }
                    h2 { color: #404b44; }
                    p { font-family: 'Inter Tight', Sans-serif;font-weight: 400; font-size: 14px;}
                    .details { background: #eef9f3; padding: 10px; border-radius: 5px; }
                    .footer { margin-top: 20px; font-size: 12px; color: #777; }
                </style>
            </head>
            <body>
                <div class='container'>
                    <h2>Détails de votre simulation :</h2>    
                    <p> Bonjour <b>$prenom</b>,</p><br/>                        
                                   
                    <div class='details'>
                        <div class='details'>
                            " . wpautop($simulation_details) . "
                        </div>
                    </div>

                    <p class='footer'>Ceci est un message automatique, merci de ne pas répondre.</p>
                </div>
            </body>
            </html>
            ";

        // Envoyer l'email
        if (wp_mail($to, $subject, $body, $headers)) {
            // Redirection après l'envoi réussi du mail
            if (!headers_sent()) {
                wp_safe_redirect(site_url('/detail-simulation/'));
                exit();
            } else {
                echo '<script>window.location.href = "' . site_url('/detail-simulation/') . '";</script>';
            }
           
        } else {
            echo '<p>Une erreur s\'est produite lors de l\'envoi du message.</p>';
        }
    }
}


// Shortcode pour afficher le formulaire
function shortcode_formulaire() {
    ob_start();
    afficher_formulaire();
    traiter_formulaire();
    return ob_get_clean();
}

// Enregistrer le shortcode
function enregistrer_shortcode() {
    add_shortcode('mon_formulaire', 'shortcode_formulaire');
}

add_action('init', 'enregistrer_shortcode');