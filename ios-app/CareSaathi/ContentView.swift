import SwiftUI

struct ContentView: View {
    @EnvironmentObject var api: CareSaathiAPI
    @State private var selectedTab = 0

    var body: some View {
        TabView(selection: $selectedTab) {
            HomeServicesView()
                .tabItem { Label("Services", systemImage: "heart.text.square") }
                .tag(0)

            AssistantView()
                .tabItem { Label("Care AI", systemImage: "waveform.circle") }
                .tag(1)

            SosSupportView()
                .tabItem { Label("SOS", systemImage: "exclamationmark.shield") }
                .tag(2)
        }
        .task {
            await api.loadCatalog()
        }
    }
}

struct HomeServicesView: View {
    @EnvironmentObject var api: CareSaathiAPI

    var body: some View {
        NavigationStack {
            List(api.services) { svc in
                VStack(alignment: .leading, spacing: 6) {
                    Text(svc.nameEn).font(.headline)
                    Text(svc.descriptionEn).font(.subheadline).foregroundStyle(.secondary)
                    Text("₹\(svc.basePrice1Hr) / 1 hr • ₹\(svc.basePrice2Hr) / 2 hr")
                        .font(.caption.bold())
                        .foregroundStyle(Color.accentColor)
                }
                .padding(.vertical, 4)
            }
            .navigationTitle("Care Saathi")
        }
    }
}

struct AssistantView: View {
    @EnvironmentObject var api: CareSaathiAPI
    @State private var prompt = ""
    @State private var reply = "Ask Care Saathi Assistant about services, prices, or booking."
    @State private var companionMode = false

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                Toggle("AI Companion Mode", isOn: $companionMode)
                    .padding(.horizontal)

                Text(reply)
                    .padding()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color(.secondarySystemBackground))
                    .clipShape(RoundedRectangle(cornerRadius: 14))
                    .padding(.horizontal)

                HStack {
                    TextField("Ask in Hindi or English...", text: $prompt)
                        .textFieldStyle(.roundedBorder)
                    Button("Send") {
                        let q = prompt
                        prompt = ""
                        Task {
                            reply = await api.askAssistant(
                                message: q,
                                mode: companionMode ? "COMPANION" : "ASSISTANT"
                            )
                        }
                    }
                    .buttonStyle(.borderedProminent)
                }
                .padding(.horizontal)
                Spacer()
            }
            .navigationTitle("Care Saathi AI")
        }
    }
}

struct SosSupportView: View {
    var body: some View {
        NavigationStack {
            VStack(spacing: 18) {
                Text("Care Saathi is a non-clinical personal hygiene service and is NOT an ambulance or medical emergency service.")
                    .font(.footnote)
                    .multilineTextAlignment(.center)
                    .padding()
                    .background(Color.red.opacity(0.1))
                    .clipShape(RoundedRectangle(cornerRadius: 12))

                Link("Call National Emergency (112)", destination: URL(string: "tel:112")!)
                    .buttonStyle(.borderedProminent)
                    .tint(.red)

                Link("Call Ambulance (108)", destination: URL(string: "tel:108")!)
                    .buttonStyle(.bordered)
                Spacer()
            }
            .padding()
            .navigationTitle("Emergency Support")
        }
    }
}
