import React, { useEffect, useMemo, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import client from '../api'
import meSeed from '../data/me.json'
import Sidebar from './Sidebar'
import Header from './Header'
import { itemForPath, pathForItem } from './navigation'

const DEFAULT_ACCOUNT = 'northwind'

// Adds the current account to any path that needs it. /api/me is per user,
// not per account, so it goes through untouched.
function withAccount(path, account) {
  if (path.startsWith('/api/me')) return path
  if (path.includes('account=')) return path
  const joiner = path.includes('?') ? '&' : '?'
  return `${path}${joiner}account=${encodeURIComponent(account)}`
}

export default function DashboardLayout() {
  const location = useLocation()
  const navigate = useNavigate()

  const [account, setAccount] = useState(DEFAULT_ACCOUNT)
  const [me, setMe] = useState(null)
  const [customers, setCustomers] = useState([])
  const [customersLoading, setCustomersLoading] = useState(location.pathname === '/customers')
  const [customersError, setCustomersError] = useState(null)
  const [activeItem, setActiveItem] = useState(() => itemForPath(location.pathname))
  const [collapsed, setCollapsed] = useState(false)

  // Small wrapper so pages don't have to know which account is selected.
  const api = useMemo(
    () => ({
      get: (path) => client.get(withAccount(path, account)),
      patch: (path, body) => client.patch(path, body),
    }),
    [account]
  )

  useEffect(() => {
    if (location.pathname === '/customers') {
      if (!me) setMe(meSeed)
      return undefined
    }
    if (me) return undefined

    let cancelled = false
    api.get('/api/me').then((user) => {
      if (!cancelled) setMe(user)
    })
    return () => {
      cancelled = true
    }
  }, [api, location.pathname, me])

  useEffect(() => {
    if (location.pathname !== '/customers') return undefined

    let cancelled = false

    async function loadCustomersPage() {
      setCustomersLoading(true)
      setCustomersError(null)
      try {
        const data = await api.get('/api/customers')
        if (cancelled) return
        setCustomers(data)
      } catch (err) {
        if (!cancelled) setCustomersError(err.message)
      } finally {
        if (!cancelled) setCustomersLoading(false)
      }
    }

    loadCustomersPage()

    return () => {
      cancelled = true
    }
  }, [api, location.pathname])

  // The sidebar owns the active item so the highlight moves straight away;
  // the URL follows. Deep links and the back button go the other way.
  useEffect(() => {
    const target = pathForItem(activeItem)
    if (target !== location.pathname) {
      navigate(target)
    }
  }, [activeItem])

  useEffect(() => {
    const current = itemForPath(location.pathname)
    if (current !== activeItem) {
      setActiveItem(current)
    }
  }, [location.pathname])

  const outletContext = useMemo(
    () => ({
      api,
      account,
      me,
      customers,
      customersLoading,
      customersError,
      onCustomerSaved: (updatedCustomer) => {
        setCustomers((currentRows) =>
          currentRows.map((row) => (row.id === updatedCustomer.id ? updatedCustomer : row))
        )
      },
    }),
    [api, account, me, customers, customersLoading, customersError]
  )

  const accounts = me ? me.accounts : []

  return (
    <div className={`shell ${collapsed ? 'shell--collapsed' : ''}`}>
      <Sidebar
        activeItem={activeItem}
        collapsed={collapsed}
        onSelect={setActiveItem}
        onToggleCollapse={() => setCollapsed((value) => !value)}
      />
      <div className="shell__main">
        <Header
          activeItem={activeItem}
          account={account}
          accounts={accounts}
          me={me}
          onChangeAccount={setAccount}
        />
        <main className="content">
          <Outlet context={outletContext} />
        </main>
      </div>
    </div>
  )
}
