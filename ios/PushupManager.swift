import Foundation
import ARKit
import AVFoundation
import UIKit

@objc(PushupManager)
class PushupManager: RCTEventEmitter {

  private var pushupRecognition: PushupRecognition?
  private var arSession: ARSession?

  override func supportedEvents() -> [String]! {
    return ["onPushupCount", "onPushupGoingDown"]
  }

  // 얼굴 추적(TrueDepth) 을 쓸 수 있는 기기인지. iPad·Face ID 없는 iPhone 은 false → JS 가 화면을 눌러 세는 방식으로 바꾼다
  override func constantsToExport() -> [AnyHashable : Any]! {
    return ["faceTrackingSupported": ARFaceTrackingConfiguration.isSupported]
  }

  // 카메라 권한을 아직 안 물어봤으면 묻고 답을 돌려준다. asked = 이번에 창을 띄웠는지
  @objc(askCameraPermission:rejecter:)
  func askCameraPermission(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: RCTPromiseRejectBlock) {
    let status = AVCaptureDevice.authorizationStatus(for: .video)
    guard ARFaceTrackingConfiguration.isSupported, status == .notDetermined else {
      resolve(["asked": false, "granted": status == .authorized])
      return
    }
    AVCaptureDevice.requestAccess(for: .video) { granted in
      resolve(["asked": true, "granted": granted])
    }
  }

  @objc func startPushupSession() {
    guard ARFaceTrackingConfiguration.isSupported else {
      print("Face tracking is not supported on this device")
      return
    }
    DispatchQueue.main.async {
      // Create AR session (without view)
      let arSession = ARSession()

      // Configure AR session
      let configuration = ARFaceTrackingConfiguration()
      arSession.run(configuration)

      // Set up pushup recognition
      let recognition = PushupRecognition()
      recognition.onPushupCount = { [weak self] count in
        self?.sendEvent(withName: "onPushupCount", body: ["count": count])
      }
      recognition.onGoingDown = { [weak self] isGoingDown in
        self?.sendEvent(withName: "onPushupGoingDown", body: ["isGoingDown": isGoingDown])
      }
      self.pushupRecognition = recognition

      // Set up delegate for AR session
      arSession.delegate = recognition

      // Store session
      self.arSession = arSession

      print("Pushup session started in background")
    }
  }

  @objc func pausePushupSession() {
    DispatchQueue.main.async {
      self.pushupRecognition?.isPaused = true
      print("Pushup session paused")
    }
  }

  @objc func resumePushupSession() {
    DispatchQueue.main.async {
      self.pushupRecognition?.isPaused = false
      print("Pushup session resumed")
    }
  }

  @objc func stopPushupSession() {
    DispatchQueue.main.async {
      self.arSession?.pause()
      self.arSession = nil
      self.pushupRecognition = nil
      print("Pushup session stopped")
    }
  }

  // Required for React Native modules
  @objc override static func requiresMainQueueSetup() -> Bool {
    return true
  }
}
