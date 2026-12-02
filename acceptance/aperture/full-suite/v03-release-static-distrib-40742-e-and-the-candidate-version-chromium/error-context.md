# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: v03-release.spec.ts >> static distribution includes full licenses, exact source provenance and the candidate version
- Location: ..\..\Skimmer-Scraper\tests\e2e\v03-release.spec.ts:6:1

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: false
Received: true
```

# Test source

```ts
  1  | import {test,expect} from '@playwright/test';
  2  | import {writeFileSync} from 'node:fs';
  3  | import packageInfo from '../../package.json' with {type:'json'};
  4  | const {version}=packageInfo;
  5  | 
  6  | test('static distribution includes full licenses, exact source provenance and the candidate version',async({page,request})=>{
  7  |  const metadata=await request.get('/build-info.json');expect(metadata.ok()).toBe(true);const info=await metadata.json();
> 8  |  expect(info.version).toBe(version);expect(info.sourceCommit).toMatch(/^[a-f0-9]{40}$/);expect(info.dirty).toBe(false);
     |                                                                                                            ^ Error: expect(received).toBe(expected) // Object.is equality
  9  |  for(const [file,content]of [['LICENSE','GNU AFFERO GENERAL PUBLIC LICENSE'],['licenses/PROJECT-MIT-v0.2.0.txt','Permission is hereby granted'],['licenses/THIRD-PARTY-NOTICES.txt','SIL OPEN FONT LICENSE'],['CREDITS.md','AGPL-3.0-only']]){
  10 |   const response=await request.get(`/${file}`);expect(response.ok()).toBe(true);expect(await response.text()).toContain(content);
  11 |  }
  12 |  await page.goto('/?seed=334458');await page.locator('#title-screen').getByRole('link', {name:'游戏教程'}).click();await expect(page.locator('#game-version')).toHaveText(`v${version}`);
  13 |  await expect(page.getByRole('link',{name:'源码 · AGPL-3.0'})).toHaveAttribute('href',info.sourceUrl);
  14 |  writeFileSync('evidence/v0.3/phase-6-distribution.json',JSON.stringify({status:'passed',info,fullAgpl:true,historicalMit:true,runtimeAndFontNotices:true},null,2));
  15 | });
  16 | 
```