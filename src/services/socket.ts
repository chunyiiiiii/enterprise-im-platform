import { io, type Socket } from "socket.io-client"
import type { ClientToServerEvents, ServerToClientEvents } from "@shared/events"
import { browserTokenStorage, type TokenStorage } from "./http"

export type SocketConnectionState = "disconnected" | "connecting" | "connected" | "error"

type ImSocket = Socket<ServerToClientEvents, ClientToServerEvents>
type StateListener = () => void

interface ServerEventSubscriber {
  on<EventName extends keyof ServerToClientEvents & string>(
    event: EventName,
    listener: ServerToClientEvents[EventName],
  ): void
  off<EventName extends keyof ServerToClientEvents & string>(
    event: EventName,
    listener: ServerToClientEvents[EventName],
  ): void
}

export interface SocketServiceOptions {
  url?: string
  path?: string
  tokenStorage?: TokenStorage
}

export class SocketService {
  private socket: ImSocket | null = null
  private state: SocketConnectionState = "disconnected"
  private readonly stateListeners = new Set<StateListener>()
  private readonly url: string
  private readonly path: string
  private readonly tokenStorage: TokenStorage

  constructor(options: SocketServiceOptions = {}) {
    this.url = options.url ?? "/"
    this.path = options.path ?? "/socket.io"
    this.tokenStorage = options.tokenStorage ?? browserTokenStorage
  }

  getConnectionState = () => this.state

  subscribeConnectionState = (listener: StateListener) => {
    this.stateListeners.add(listener)
    return () => this.stateListeners.delete(listener)
  }

  connect(accessToken = this.tokenStorage.getAccessToken()) {
    if (!this.socket) {
      this.socket = this.createSocket(accessToken)
    } else {
      this.socket.auth = { token: accessToken }
    }

    if (!this.socket.connected) {
      this.setState("connecting")
      this.socket.connect()
    }

    return this.socket
  }

  disconnect() {
    this.socket?.disconnect()
    this.setState("disconnected")
  }

  getSocket() {
    return this.socket
  }

  on<EventName extends keyof ServerToClientEvents & string>(
    event: EventName,
    listener: ServerToClientEvents[EventName],
  ) {
    const socket = this.socket ?? this.connect()
    const subscriber = socket as unknown as ServerEventSubscriber
    subscriber.on(event, listener)
    return () => subscriber.off(event, listener)
  }

  emit<EventName extends keyof ClientToServerEvents & string>(
    event: EventName,
    ...args: Parameters<ClientToServerEvents[EventName]>
  ) {
    const socket = this.socket ?? this.connect()
    socket.emit(event, ...args)
  }

  private createSocket(accessToken: string | null) {
    const socket: ImSocket = io(this.url, {
      path: this.path,
      autoConnect: false,
      auth: { token: accessToken },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 5_000,
    })

    socket.on("connect", () => this.setState("connected"))
    socket.on("disconnect", () => this.setState("disconnected"))
    socket.on("connect_error", () => this.setState("error"))
    socket.io.on("reconnect_attempt", () => this.setState("connecting"))

    return socket
  }

  private setState(nextState: SocketConnectionState) {
    if (nextState === this.state) {
      return
    }

    this.state = nextState
    this.stateListeners.forEach((listener) => listener())
  }
}

export const socketService = new SocketService()
