import { useCallback, useEffect, useState } from 'react'
import {
  ApiError,
  createProduct,
  deleteProduct,
  getProducts,
  hasSession,
  login,
  logout,
  updateProduct,
} from './services/api.js'
import './App.css'

const EMPTY_PRODUCT = {
  product_name: '',
  description: '',
  price: '',
  quantity: '',
}

function formatPrice(value) {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
  }).format(Number(value) || 0)
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value.replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString()
}

function App() {
  const [authenticated, setAuthenticated] = useState(hasSession)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(hasSession)
  const [submitting, setSubmitting] = useState(false)
  const [loginError, setLoginError] = useState('')
  const [pageError, setPageError] = useState('')
  const [notice, setNotice] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_PRODUCT)

  const fetchProducts = useCallback(async () => {
    const response = await getProducts()
    return Array.isArray(response.data) ? response.data : []
  }, [])

  const loadProducts = useCallback(async () => {
    try {
      const productList = await fetchProducts()
      setPageError('')
      setProducts(productList)
    } catch (error) {
      setPageError(error.message)
      if (error instanceof ApiError && error.status === 401) {
        setAuthenticated(false)
        setProducts([])
      }
    } finally {
      setLoading(false)
    }
  }, [fetchProducts])

  useEffect(() => {
    if (!authenticated) return undefined

    let active = true

    fetchProducts()
      .then((productList) => {
        if (!active) return
        setPageError('')
        setProducts(productList)
      })
      .catch((error) => {
        if (!active) return
        setPageError(error.message)
        if (error instanceof ApiError && error.status === 401) {
          setAuthenticated(false)
          setProducts([])
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [authenticated, fetchProducts])

  async function handleLogin(event) {
    event.preventDefault()
    setLoginError('')
    setSubmitting(true)

    try {
      await login(username.trim(), password)
      setPassword('')
      setLoading(true)
      setAuthenticated(true)
      setNotice('')
    } catch (error) {
      setLoginError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  function openCreateForm() {
    setEditingId(null)
    setForm(EMPTY_PRODUCT)
    setPageError('')
    setModalOpen(true)
  }

  function openEditForm(product) {
    setEditingId(product.id)
    setForm({
      product_name: product.product_name || '',
      description: product.description || '',
      price: String(product.price ?? ''),
      quantity: String(product.quantity ?? ''),
    })
    setPageError('')
    setModalOpen(true)
  }

  async function handleSaveProduct(event) {
    event.preventDefault()
    setSubmitting(true)
    setPageError('')
    setNotice('')

    const product = {
      product_name: form.product_name.trim(),
      description: form.description.trim(),
      price: Number(form.price),
      quantity: Number(form.quantity),
    }

    try {
      if (editingId === null) {
        await createProduct(product)
        setNotice('Product added successfully.')
      } else {
        await updateProduct(editingId, product)
        setNotice('Product updated successfully.')
      }

      setModalOpen(false)
      setLoading(true)
      await loadProducts()
    } catch (error) {
      setPageError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(product) {
    const confirmed = window.confirm(`Delete "${product.product_name}"? This cannot be undone.`)
    if (!confirmed) return

    setPageError('')
    setNotice('')

    try {
      await deleteProduct(product.id)
      setNotice('Product deleted successfully.')
      setLoading(true)
      await loadProducts()
    } catch (error) {
      setPageError(error.message)
    }
  }

  async function handleLogout() {
    setPageError('')
    setNotice('')

    try {
      await logout()
      setNotice('Logged out successfully.')
    } catch (error) {
      setPageError(`Your local session was cleared, but the server logout failed: ${error.message}`)
    } finally {
      setAuthenticated(false)
      setProducts([])
    }
  }

  return (
    <main className="app-shell">
      {!authenticated ? (
        <section className="login-layout">
          <div className="login-aside">
            <div className="brand-mark">L</div>
            <p className="eyebrow">PRODUCT MANAGEMENT</p>
            <h1>Keep your inventory in view.</h1>
            <p className="aside-copy">
              Sign in to manage products connected to your LavaLust API.
            </p>
            <div className="aside-decoration" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="login-panel">
            <form className="login-card" onSubmit={handleLogin}>
              <p className="eyebrow">WELCOME BACK</p>
              <h2>Sign in</h2>
              <p className="muted">Use your configured Lab 6 API account.</p>

              {loginError && <p className="alert alert-error" role="alert">{loginError}</p>}

              <label htmlFor="username">Username</label>
              <input
                autoComplete="username"
                id="username"
                onChange={(event) => setUsername(event.target.value)}
                required
                value={username}
              />

              <label htmlFor="password">Password</label>
              <input
                autoComplete="current-password"
                id="password"
                onChange={(event) => setPassword(event.target.value)}
                required
                type="password"
                value={password}
              />

              <button className="button button-primary button-wide" disabled={submitting} type="submit">
                {submitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
          </div>
        </section>
      ) : (
        <div className="dashboard">
          <aside className="sidebar">
            <a className="brand" href="#dashboard" aria-label="Product desk home">
              <span className="brand-mark">L</span>
              <span>Product Desk</span>
            </a>
            <div className="sidebar-label">WORKSPACE</div>
            <a className="nav-item nav-item-active" href="#products">
              <span className="nav-icon" aria-hidden="true">▦</span>
              Products
            </a>
            <div className="sidebar-footer">
              <span className="status-dot" />
              Connected to LavaLust API
            </div>
          </aside>

          <section className="main-panel" id="dashboard">
            <header className="topbar">
              <div>
                <p className="eyebrow">INVENTORY</p>
                <h1>Products</h1>
              </div>
              <button className="button button-quiet" onClick={handleLogout} type="button">
                Sign out
              </button>
            </header>

            <div className="content">
              {notice && <p className="alert alert-success" role="status">{notice}</p>}
              {pageError && <p className="alert alert-error" role="alert">{pageError}</p>}

              <div className="summary-row">
                <div>
                  <h2>Product inventory</h2>
                  <p className="muted">Manage the items stored in your Lab 6 database.</p>
                </div>
                <div className="toolbar">
                  <button
                    className="button button-secondary"
                    disabled={loading}
                    onClick={() => {
                      setLoading(true)
                      loadProducts()
                    }}
                    type="button"
                  >
                    {loading ? 'Refreshing…' : 'Refresh'}
                  </button>
                  <button className="button button-primary" onClick={openCreateForm} type="button">
                    <span aria-hidden="true">＋</span> Add product
                  </button>
                </div>
              </div>

              <section className="inventory-card" id="products">
                <div className="inventory-heading">
                  <div>
                    <h3>All products</h3>
                    <p className="muted">{products.length} items</p>
                  </div>
                  <span className="count-badge">{products.length}</span>
                </div>

                {loading ? (
                  <div className="empty-state">
                    <span className="spinner" aria-hidden="true" />
                    <p>Loading products…</p>
                  </div>
                ) : products.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon" aria-hidden="true">▦</div>
                    <h3>No products yet</h3>
                    <p className="muted">Add your first product to start managing inventory.</p>
                    <button className="button button-primary" onClick={openCreateForm} type="button">
                      Add your first product
                    </button>
                  </div>
                ) : (
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Product</th>
                          <th>Price</th>
                          <th>Quantity</th>
                          <th>Created</th>
                          <th><span className="sr-only">Actions</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((product) => (
                          <tr key={product.id}>
                            <td className="id-cell">#{product.id}</td>
                            <td>
                              <div className="product-cell">
                                <span className="product-avatar">
                                  {(product.product_name || '?').slice(0, 1).toUpperCase()}
                                </span>
                                <span>
                                  <strong>{product.product_name}</strong>
                                  <small>{product.description || 'No description'}</small>
                                </span>
                              </div>
                            </td>
                            <td className="price-cell">{formatPrice(product.price)}</td>
                            <td>
                              <span className={`quantity-pill ${Number(product.quantity) === 0 ? 'quantity-empty' : ''}`}>
                                {product.quantity}
                              </span>
                            </td>
                            <td className="date-cell">{formatDate(product.created_at)}</td>
                            <td>
                              <div className="row-actions">
                                <button
                                  aria-label={`Edit ${product.product_name}`}
                                  className="icon-button"
                                  onClick={() => openEditForm(product)}
                                  type="button"
                                >
                                  Edit
                                </button>
                                <button
                                  aria-label={`Delete ${product.product_name}`}
                                  className="icon-button icon-button-danger"
                                  onClick={() => handleDelete(product)}
                                  type="button"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
              <footer className="page-footer">Product Desk <span>·</span> LavaLust API</footer>
            </div>
          </section>
        </div>
      )}

      {modalOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) setModalOpen(false)
          }}
        >
          <section aria-labelledby="product-form-title" aria-modal="true" className="product-modal" role="dialog">
            <div className="modal-heading">
              <div>
                <p className="eyebrow">{editingId === null ? 'NEW ITEM' : `PRODUCT #${editingId}`}</p>
                <h2 id="product-form-title">{editingId === null ? 'Add product' : 'Edit product'}</h2>
              </div>
              <button
                aria-label="Close form"
                className="close-button"
                disabled={submitting}
                onClick={() => setModalOpen(false)}
                type="button"
              >
                ×
              </button>
            </div>

            <form className="product-form" onSubmit={handleSaveProduct}>
              {pageError && <p className="alert alert-error" role="alert">{pageError}</p>}
              <label htmlFor="product-name">Product name</label>
              <input
                autoFocus
                id="product-name"
                maxLength={100}
                onChange={(event) => setForm({ ...form, product_name: event.target.value })}
                required
                value={form.product_name}
              />

              <label htmlFor="product-description">Description <span className="optional">Optional</span></label>
              <textarea
                id="product-description"
                onChange={(event) => setForm({ ...form, description: event.target.value })}
                rows="3"
                value={form.description}
              />

              <div className="form-grid">
                <div>
                  <label htmlFor="product-price">Price</label>
                  <input
                    id="product-price"
                    min="0"
                    onChange={(event) => setForm({ ...form, price: event.target.value })}
                    required
                    step="0.01"
                    type="number"
                    value={form.price}
                  />
                </div>
                <div>
                  <label htmlFor="product-quantity">Quantity</label>
                  <input
                    id="product-quantity"
                    min="0"
                    onChange={(event) => setForm({ ...form, quantity: event.target.value })}
                    required
                    step="1"
                    type="number"
                    value={form.quantity}
                  />
                </div>
              </div>

              <div className="modal-actions">
                <button
                  className="button button-secondary"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  type="button"
                >
                  Cancel
                </button>
                <button className="button button-primary" disabled={submitting} type="submit">
                  {submitting ? 'Saving…' : editingId === null ? 'Save product' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
