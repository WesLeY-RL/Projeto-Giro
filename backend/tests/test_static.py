"""Verificações estruturais da migração; não substituem execução PostgreSQL."""
import pathlib
import re
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]
SQL = (ROOT / 'migrations/001_core.sql').read_text()

class MigrationStructure(unittest.TestCase):
    def test_single_transaction(self):
        self.assertTrue(re.search(r'^begin;$', SQL, re.MULTILINE))
        self.assertTrue(SQL.rstrip().endswith('commit;'))

    def test_every_public_table_enables_rls_with_policy(self):
        tables = re.findall(r'create table public\.(\w+)\s*\(', SQL)
        self.assertGreaterEqual(len(tables), 11)
        for table in tables:
            self.assertIn(f'alter table public.{table} enable row level security;', SQL)
            self.assertRegex(SQL, fr'create policy \w+ on public\.{table} for select')
        self.assertNotRegex(SQL, r'create policy[^;]+for (insert|update|delete|all)')

    def test_no_default_definer_execution(self):
        functions = re.findall(r'create function (\w+\.\w+)\(', SQL)
        self.assertGreaterEqual(len(functions), 7)
        for fn in functions:
            self.assertRegex(SQL, fr'revoke all on function[^;]*{re.escape(fn)}\(')
        self.assertEqual(SQL.count("security definer set search_path = ''"), len(functions))
        self.assertNotRegex(SQL, r'grant execute on function[^;]*to (anon|public)')

    def test_master_requires_mfa_and_uid(self):
        self.assertIn("auth.jwt()->>'aal')='aal2'", SQL)
        self.assertIn('m.user_id=(select auth.uid())', SQL)
        self.assertNotIn('girozelo@gmail.com', SQL)
        self.assertIn('on delete restrict', SQL)
        self.assertIn('if not gz_private.is_master() then', SQL)

    def test_version_seed_and_contract_snapshot(self):
        for token in ("('essencial','v1',2490,23904", "('starter','v1',4990,47904",
                      "('gestao','v1',11990,115104", "('business','v1',24990,239904"):
            self.assertIn(token, SQL)
        self.assertIn('foreign key(plan_id,version_id) references public.gz_plan_versions', SQL)
        pub = SQL.split('create function public.gz_publish_plan', 1)[1].split('end $$;', 1)[0]
        self.assertNotIn('update public.gz_subscriptions', pub)

    def test_sales_transaction_guards(self):
        sale = SQL.split('create function public.gz_record_sale', 1)[1]
        self.assertIn('unique(company_id,request_id)', SQL)
        self.assertIn('request_fingerprint', SQL)
        self.assertIn('for update', sale)
        self.assertIn('v_total<>v_paid', sale)
        self.assertIn('v_product.stock<v_q', sale)
        self.assertIn('company_id=p_company and id=v_pid', sale)
        for table in ('gz_sales','gz_sale_items','gz_stock_movements','gz_ledger','gz_audit'):
            self.assertIn(f'insert into public.{table}', sale)
        self.assertIn('foreign key(company_id,product_id) references public.gz_products(company_id,id)', SQL)

if __name__ == '__main__':
    unittest.main()
