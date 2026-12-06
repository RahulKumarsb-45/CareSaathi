import Foundation
import AVFoundation

struct CareServiceDTO: Codable, Identifiable {
    let id: String
    let slug: String
    let nameEn: String
    let nameHi: String
    let descriptionEn: String
    let basePrice1Hr: Int
    let basePrice2Hr: Int
}

struct CatalogResponse: Codable {
    let services: [CareServiceDTO]
}

struct AuthResponse: Codable {
    let token: String
    let user: UserDTO
}

struct UserDTO: Codable {
    let id: String
    let fullName: String
    let mobile: String
    let role: String
    let referralCode: String
}

struct AiReplyDTO: Codable {
    let reply: String
    let intent: String
}

@MainActor
class CareSaathiAPI: ObservableObject {
    @Published var baseURL: String = "http://localhost:3000"
    @Published var token: String? = nil
    @Published var currentUser: UserDTO? = nil
    @Published var services: [CareServiceDTO] = []

    private let synthesizer = AVSpeechSynthesizer()

    func loadCatalog() async {
        guard let url = URL(string: "\(baseURL)/api/catalog") else { return }
        do {
            let (data, _) = try await URLSession.shared.data(from: url)
            let decoded = try JSONDecoder().decode(CatalogResponse.self, from: data)
            self.services = decoded.services
        } catch {
            print("Catalog load error: \(error)")
        }
    }

    func login(mobile: String, password: String) async throws {
        guard let url = URL(string: "\(baseURL)/api/auth/login") else { return }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: [
            "mobileOrEmail": mobile,
            "password": password
        ])
        let (data, res) = try await URLSession.shared.data(for: req)
        guard let http = res as? HTTPURLResponse, http.statusCode == 200 else {
            throw URLError(.userAuthenticationRequired)
        }
        let decoded = try JSONDecoder().decode(AuthResponse.self, from: data)
        self.token = decoded.token
        self.currentUser = decoded.user
    }

    func askAssistant(message: String, mode: String = "ASSISTANT", lang: String = "en") async -> String {
        guard let url = URL(string: "\(baseURL)/api/ai/chat") else { return "Invalid URL" }
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let token { req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        req.httpBody = try? JSONSerialization.data(withJSONObject: [
            "message": message,
            "mode": mode,
            "lang": lang
        ])
        do {
            let (data, _) = try await URLSession.shared.data(for: req)
            let decoded = try JSONDecoder().decode(AiReplyDTO.self, from: data)
            speak(decoded.reply, lang: lang)
            return decoded.reply
        } catch {
            return "Unable to reach Care Saathi Assistant."
        }
    }

    func speak(_ text: String, lang: String) {
        let utterance = AVSpeechUtterance(string: text)
        utterance.voice = AVSpeechSynthesisVoice(language: lang == "hi" ? "hi-IN" : "en-IN")
        synthesizer.speak(utterance)
    }
}
