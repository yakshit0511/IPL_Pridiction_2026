import { Component } from 'react'

class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error) {
    console.error('Error caught by boundary:', error)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null })
    window.location.reload()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#05080f]">
          <div className="text-center">
            <h1 className="mb-4 text-4xl font-bold text-white">😅 Oops!</h1>
            <p className="mb-6 text-lg text-white/70">Something went wrong. Please try again.</p>
            <p className="mb-8 text-sm text-white/50">{this.state.error?.message}</p>
            <button
              onClick={this.handleRetry}
              className="rounded-lg bg-[#FFD700] px-6 py-3 font-semibold text-black transition-all duration-300 hover:shadow-[0_0_20px_rgba(255,215,0,0.4)]"
            >
              Reload Page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
