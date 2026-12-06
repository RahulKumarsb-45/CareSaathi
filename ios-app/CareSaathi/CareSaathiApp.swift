import SwiftUI

@main
struct CareSaathiApp: App {
    @StateObject private var api = CareSaathiAPI()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(api)
                .tint(Color(red: 0.06, green: 0.36, blue: 0.35))
        }
    }
}
