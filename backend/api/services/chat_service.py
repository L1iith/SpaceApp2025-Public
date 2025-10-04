import os
import logging
from typing import Dict, Any, List, Optional
import requests
from .koi_service import koi_service

logger = logging.getLogger(__name__)

class ChatService:
    def __init__(self):
        # Configure Ollama API
        self.ollama_url = os.getenv("OLLAMA_API_URL", "http://host.docker.internal:11434")
        self.model_name = os.getenv("OLLAMA_MODEL", "llama3.2")

        # Check if Ollama is available
        try:
            response = requests.get(f"{self.ollama_url}/api/tags", timeout=5)
            if response.status_code == 200:
                self.enabled = True
                logger.info(f"Ollama chat service initialized successfully with {self.model_name}")
            else:
                self.enabled = False
                logger.warning(f"Ollama API returned status {response.status_code}. Using fallback responses.")
        except Exception as e:
            self.enabled = False
            logger.warning(f"Ollama not available at {self.ollama_url}: {e}. Using fallback responses.")

    def generate_response(
        self,
        message: str,
        koi_id: Optional[str] = None,
        context: Optional[Dict[str, Any]] = None,
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> str:
        """Generate AI response based on user message and context"""

        logger.info(f"=== ChatService.generate_response called ===")
        logger.info(f"Ollama enabled: {self.enabled}")
        logger.info(f"Message: {message[:100]}...")
        logger.info(f"KOI ID: {koi_id}")

        if not self.enabled:
            logger.warning("Ollama not enabled, using fallback response")
            return self._generate_fallback_response(message, koi_id, context)

        try:
            logger.info("Starting Ollama API call...")

            # Enhance context with database search if relevant
            enhanced_context = self._enhance_context_with_data(message, koi_id, context)
            logger.info(f"Enhanced context keys: {list(enhanced_context.keys())}")

            # Build system prompt with enhanced context
            system_prompt = self._build_system_prompt(koi_id, enhanced_context)
            logger.info(f"System prompt built (length: {len(system_prompt)} chars)")

            # Build full prompt with conversation history
            full_prompt = self._build_ollama_prompt(system_prompt, message, conversation_history)
            logger.info(f"Full prompt built (length: {len(full_prompt)} chars)")

            # Call Ollama API
            ollama_endpoint = f"{self.ollama_url}/api/generate"
            logger.info(f"Calling Ollama at: {ollama_endpoint}")
            logger.info(f"Using model: {self.model_name}")

            response = requests.post(
                ollama_endpoint,
                json={
                    "model": self.model_name,
                    "prompt": full_prompt,
                    "stream": False,
                    "options": {
                        "temperature": 0.7,
                        "top_p": 0.9,
                        "max_tokens": 500
                    }
                },
                timeout=30
            )

            logger.info(f"Ollama response status: {response.status_code}")

            if response.status_code == 200:
                result = response.json()
                ai_response = result.get("response", "").strip()
                logger.info(f"✅ Ollama response received (length: {len(ai_response)} chars)")
                logger.info(f"Response preview: {ai_response[:200]}...")
                return ai_response
            else:
                logger.error(f"❌ Ollama API error: {response.status_code}")
                logger.error(f"Response body: {response.text}")
                return self._generate_fallback_response(message, koi_id, context)

        except Exception as e:
            logger.error(f"❌ Exception generating AI response: {type(e).__name__}: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return self._generate_fallback_response(message, koi_id, context)

    def _build_ollama_prompt(
        self,
        system_prompt: str,
        message: str,
        conversation_history: Optional[List[Dict[str, str]]] = None
    ) -> str:
        """Build complete prompt for Ollama including conversation history"""

        prompt_parts = [system_prompt, ""]

        # Add conversation history
        if conversation_history:
            prompt_parts.append("Previous conversation:")
            for msg in conversation_history[-6:]:  # Last 6 messages for context
                role = "User" if msg.get("role") == "user" else "Assistant"
                content = msg.get("content", "")
                prompt_parts.append(f"{role}: {content}")
            prompt_parts.append("")

        # Add current message
        prompt_parts.append(f"User: {message}")
        prompt_parts.append("Assistant:")

        return "\n".join(prompt_parts)

    def _enhance_context_with_data(
        self,
        message: str,
        koi_id: Optional[str],
        context: Optional[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """Enhance context with database searches based on user question"""

        enhanced = context.copy() if context else {}
        message_lower = message.lower()

        try:
            # If asking about similar KOIs or comparisons
            if any(word in message_lower for word in ['similar', 'compare', 'other', 'like this']):
                if koi_id and "koi_data" in enhanced:
                    current_koi = enhanced["koi_data"]
                    # Search for similar KOIs based on period or radius
                    similar_kois = self._find_similar_kois(current_koi)
                    if similar_kois:
                        enhanced["similar_kois"] = similar_kois

            # If asking about confirmed planets or statistics
            if any(word in message_lower for word in ['confirmed', 'how many', 'statistics', 'total']):
                stats = koi_service.get_stats()
                if stats:
                    enhanced["database_stats"] = stats

            # If asking about a specific KOI that's not the current one
            if "k0" in message_lower or "koi" in message_lower:
                # Extract potential KOI IDs from message
                import re
                koi_matches = re.findall(r'K\d{5}\.\d{2}', message, re.IGNORECASE)
                if koi_matches:
                    other_koi = koi_service.get_koi_by_id(koi_matches[0])
                    if other_koi:
                        enhanced["referenced_koi"] = {
                            "id": koi_matches[0],
                            "data": other_koi
                        }

        except Exception as e:
            logger.warning(f"Error enhancing context with data: {e}")

        return enhanced

    def _find_similar_kois(self, koi_data: Dict[str, Any], limit: int = 3) -> List[Dict[str, Any]]:
        """Find similar KOIs based on orbital period"""
        try:
            if not koi_data.get("koi_period"):
                return []

            period = koi_data["koi_period"]
            # Search for KOIs with similar periods (within 20%)
            all_kois = koi_service.search_kois(limit=100)

            # Handle both list and dict return types
            koi_list = all_kois if isinstance(all_kois, list) else all_kois.get("results", [])

            similar = []
            for koi in koi_list:
                if koi.get("koi_period") and koi.get("koi_id") != koi_data.get("koi_id"):
                    koi_period = koi["koi_period"]
                    if 0.8 * period <= koi_period <= 1.2 * period:
                        similar.append({
                            "koi_id": koi["koi_id"],
                            "period": koi_period,
                            "disposition": koi.get("koi_disposition", "Unknown")
                        })
                        if len(similar) >= limit:
                            break

            logger.info(f"Found {len(similar)} similar KOIs to period {period:.2f} days")
            return similar
        except Exception as e:
            logger.error(f"Error finding similar KOIs: {e}")
            import traceback
            logger.error(f"Traceback: {traceback.format_exc()}")
            return []

    def _build_system_prompt(self, koi_id: Optional[str], context: Optional[Dict[str, Any]]) -> str:
        """Build system prompt with relevant context"""

        prompt = """You are an expert exoplanet research assistant helping astronomers analyze Kepler Objects of Interest (KOIs).
You provide clear, accurate, and scientific explanations about exoplanet data, classifications, and predictions.

Your capabilities:
- Explain exoplanet properties and orbital mechanics
- Interpret classification results and confidence levels
- Discuss transit light curves and their features
- Explain machine learning predictions (XGBoost, CNN, ensemble models)
- Provide insights on habitability factors
- Answer questions about Kepler mission data

Keep responses concise, scientific, and helpful. Use proper astronomical terminology but explain complex concepts clearly."""

        if koi_id:
            prompt += f"\n\nCurrently analyzing: {koi_id}"

        if context:
            # Add prediction results to context
            if "prediction" in context or "classification" in context:
                pred = context.get("classification", context)
                prompt += f"\n\nCurrent Analysis Results:"
                prompt += f"\n- Classification: {pred.get('prediction', 'N/A')}"
                prompt += f"\n- Confidence: {pred.get('confidence', 0) * 100:.1f}%"

                if "models" in pred:
                    models = pred["models"]
                    prompt += f"\n- XGBoost: {models.get('xgboost', 0) * 100:.1f}%"
                    prompt += f"\n- CNN: {models.get('cnn', 0) * 100:.1f}%"
                    prompt += f"\n- Ensemble: {models.get('ensemble', 0) * 100:.1f}%"

            # Add KOI data to context
            if "koi_data" in context:
                koi = context["koi_data"]
                prompt += f"\n\nKOI Properties:"
                if koi.get("koi_period"):
                    prompt += f"\n- Orbital Period: {koi['koi_period']:.2f} days"
                if koi.get("koi_depth"):
                    prompt += f"\n- Transit Depth: {koi['koi_depth']:.1f} ppm"
                if koi.get("koi_prad"):
                    prompt += f"\n- Planet Radius: {koi['koi_prad']:.2f} Earth radii"
                if koi.get("koi_teq"):
                    prompt += f"\n- Equilibrium Temp: {koi['koi_teq']:.0f} K"

            # Add radius prediction
            if "radius_prediction" in context:
                radius = context["radius_prediction"]
                prompt += f"\n\nRadius Prediction:"
                prompt += f"\n- Predicted Radius: {radius.get('predicted_radius_earth_radii', 0):.2f} Earth radii"
                prompt += f"\n- Rocky Planet: {'Yes' if radius.get('is_rocky') else 'No'}"

            # Add habitability info
            if "habitability_prediction" in context:
                hab = context["habitability_prediction"]
                prompt += f"\n\nHabitability Assessment:"
                prompt += f"\n- Status: {hab.get('prediction', 'N/A')}"
                prompt += f"\n- Confidence: {hab.get('confidence', 0) * 100:.1f}%"
                if "factors" in hab:
                    factors = hab["factors"]
                    prompt += f"\n- In Habitable Zone: {'Yes' if factors.get('in_habitable_zone') else 'No'}"
                    prompt += f"\n- Habitability Score: {factors.get('habitability_score', 0):.2f}"

            # Add database statistics
            if "database_stats" in context:
                stats = context["database_stats"]
                prompt += f"\n\nKepler Database Statistics:"
                prompt += f"\n- Total KOIs: {stats.get('total_kois', 'N/A')}"
                prompt += f"\n- Confirmed Planets: {stats.get('confirmed_planets', 'N/A')}"
                prompt += f"\n- False Positives: {stats.get('false_positives', 'N/A')}"
                prompt += f"\n- Candidates: {stats.get('candidates', 'N/A')}"

            # Add similar KOIs for comparison
            if "similar_kois" in context and context["similar_kois"]:
                prompt += f"\n\nSimilar KOIs (by orbital period):"
                for koi in context["similar_kois"][:3]:
                    prompt += f"\n- {koi['koi_id']}: {koi['period']:.2f} days ({koi['disposition']})"

            # Add referenced KOI data if user asked about another KOI
            if "referenced_koi" in context:
                ref = context["referenced_koi"]
                prompt += f"\n\nReferenced KOI ({ref['id']}):"
                if ref['data'].get('koi_period'):
                    prompt += f"\n- Period: {ref['data']['koi_period']:.2f} days"
                if ref['data'].get('koi_disposition'):
                    prompt += f"\n- Disposition: {ref['data']['koi_disposition']}"

        return prompt

    def _generate_fallback_response(
        self,
        message: str,
        koi_id: Optional[str],
        context: Optional[Dict[str, Any]]
    ) -> str:
        """Generate fallback response when Gemini is not available"""

        message_lower = message.lower()

        # Pattern matching for common questions
        if "what is" in message_lower or "explain" in message_lower:
            if "transit" in message_lower:
                return ("A transit occurs when a planet passes in front of its host star from our perspective, "
                       "causing a temporary dimming of the star's light. This dimming creates the characteristic "
                       "dip in the light curve that we use to detect exoplanets.")
            elif "koi" in message_lower:
                return ("A KOI (Kepler Object of Interest) is a candidate exoplanet detected by NASA's Kepler "
                       "Space Telescope. Each KOI requires further analysis to confirm whether it's a true "
                       "exoplanet or a false positive.")
            elif "confidence" in message_lower:
                return ("Confidence level indicates how certain our AI models are about the classification. "
                       "It's based on the ensemble prediction combining XGBoost (tabular features) and CNN "
                       "(light curve analysis). Higher confidence means more reliable classification.")

        elif "how" in message_lower:
            if "model" in message_lower or "work" in message_lower:
                return ("Our system uses an ensemble of machine learning models: XGBoost analyzes 21 engineered "
                       "features from the KOI catalog, while a CNN analyzes the phase-folded light curve. "
                       "The final prediction combines both models with weighted voting (40% XGBoost, 60% CNN).")

        elif "why" in message_lower:
            if context and "shap_explanation" in context.get("classification", {}):
                shap = context["classification"]["shap_explanation"]
                if shap.get("top_3_reasons"):
                    return f"The classification is based on these key factors:\n" + \
                           "\n".join(f"• {reason}" for reason in shap["top_3_reasons"][:3])

        # Default response with context awareness
        if koi_id and context:
            pred = context.get("classification", context)
            prediction = pred.get("prediction", "N/A")
            confidence = pred.get("confidence", 0) * 100

            return (f"Based on the analysis of {koi_id}, our models classify it as {prediction} "
                   f"with {confidence:.1f}% confidence. I can help you understand the predictions, "
                   f"explain specific features, or discuss the habitability assessment. What would you like to know?")

        return ("I'm an exoplanet research assistant. I can help you understand KOI classifications, "
               "interpret prediction results, explain transit light curves, and discuss habitability factors. "
               "What would you like to know?")

# Create singleton instance
chat_service = ChatService()
